import { Calendar, Clock, Download, Play, Search, Trash2 } from 'lucide-react';
import type { PodcastEpisode } from '../types/podcast.ts';
import { formatTimecode, sanitizeFileName } from '../utils/podcastUtils.ts';

interface RightLibrarySidebarProps {
  episodes: PodcastEpisode[];
  currentEpisodeId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onPlayEpisode: (ep: PodcastEpisode) => void;
  onDeleteEpisode: (id: string) => void;
}

export function RightLibrarySidebar({
  episodes,
  currentEpisodeId,
  searchQuery,
  onSearchChange,
  onPlayEpisode,
  onDeleteEpisode,
}: RightLibrarySidebarProps) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = episodes.filter((ep) => {
    if (!q) return true;
    return (
      ep.title.toLowerCase().includes(q) ||
      ep.language.toLowerCase().includes(q) ||
      ep.sourceName.toLowerCase().includes(q)
    );
  });

  const totalBytes = episodes.reduce(
    (sum, ep) => sum + (ep.audioBlob?.size || 0) + (ep.videoBlob?.size || 0),
    0
  );
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
  const totalSeconds = episodes.reduce((sum, ep) => sum + (ep.actualDurationSec || 0), 0);
  const totalHoursLabel =
    totalSeconds >= 3600
      ? `${(totalSeconds / 3600).toFixed(1)} hrs`
      : `${Math.round(totalSeconds / 60)} mins`;

  function handleDownload(ep: PodcastEpisode) {
    if (!ep.audioBlob) return;
    const url = URL.createObjectURL(ep.audioBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(ep.title)}.mp3`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return (
    <aside
      aria-label="My Podcast Library"
      className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#131926] p-4 sm:p-5 flex flex-col justify-between gap-4 h-full"
    >
      <div className="space-y-4 flex-1 min-h-0 flex flex-col">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          My Podcast Library
        </h2>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search..."
            aria-label="Search library podcasts"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {/* Episode Cards */}
        <div
          className="flex-1 overflow-y-auto space-y-2.5 max-h-[600px] pr-0.5"
          data-testid="recent-podcasts-list"
        >
          {episodes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-5 text-center space-y-1.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                No saved podcasts yet
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Generated podcasts stay saved here after refreshing so you can play or download MP3s anytime.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No podcasts match &ldquo;{searchQuery}&rdquo;.
            </p>
          ) : (
            filtered.map((ep) => {
              const isSelected = ep.id === currentEpisodeId;
              const dateLabel = new Date(ep.createdAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              });
              const langLabel =
                ep.language === 'hindi'
                  ? 'Hindi'
                  : ep.language === 'hinglish'
                    ? 'Hinglish'
                    : 'English';

              function handleDownloadMp4(epItem: PodcastEpisode) {
                if (!epItem.videoBlob) return;
                const url = URL.createObjectURL(epItem.videoBlob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${sanitizeFileName(epItem.title)}.mp4`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1500);
              }

              return (
                <article
                  key={ep.id}
                  className={`rounded-lg border p-3.5 space-y-2.5 transition-colors ${
                    isSelected
                      ? 'border-indigo-500/60 bg-indigo-50/60 dark:bg-[#1B2238]'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F1420] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                      {ep.title} ({langLabel})
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3 w-3" />
                        {formatTimecode(ep.actualDurationSec)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {dateLabel}
                      </span>
                      {ep.mediaType === 'video' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-indigo-600 dark:text-indigo-400">
                            Video {ep.videoCustomization?.aspectRatio || '16:9'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onPlayEpisode(ep)}
                      aria-label={`Play ${ep.title}`}
                      className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 transition-colors whitespace-nowrap"
                    >
                      <Play className="h-3 w-3" />
                      <span>Play</span>
                    </button>

                    {ep.videoBlob && (
                      <button
                        type="button"
                        onClick={() => handleDownloadMp4(ep)}
                        aria-label={`Download MP4 for ${ep.title}`}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-300 dark:border-indigo-700/70 bg-indigo-50 dark:bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-colors whitespace-nowrap"
                      >
                        <Download className="h-3 w-3" />
                        <span>MP4</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownload(ep)}
                      disabled={!ep.audioBlob}
                      aria-label={`Download MP3 for ${ep.title}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161D2C] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      <Download className="h-3 w-3" />
                      <span>{ep.videoBlob ? 'MP3' : 'Download MP3'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteEpisode(ep.id)}
                      aria-label={`Delete ${ep.title}`}
                      className="ml-auto inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161D2C] p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-500 hover:border-red-300 dark:hover:border-red-900 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Real Computed Library Summary */}
      <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] p-3">
        <div>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            Generated
          </span>
          <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {episodes.length}
          </span>
        </div>
        <div>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            Storage
          </span>
          <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {totalMb} MB
          </span>
        </div>
        <div>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            Audio Time
          </span>
          <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {totalHoursLabel}
          </span>
        </div>
      </div>
    </aside>
  );
}
