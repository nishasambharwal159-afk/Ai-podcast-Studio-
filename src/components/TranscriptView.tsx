import { useState } from 'react';
import { AudioLines, Check, Copy } from 'lucide-react';
import type { PodcastEpisode } from '../types/podcast.ts';
import {
  findActiveSegmentIndex,
  formatTimecode,
  formatTranscriptForCopy,
} from '../utils/podcastUtils.ts';

interface TranscriptViewProps {
  episode: PodcastEpisode | null;
  currentTimeSec: number;
  onSeekTo: (seconds: number) => void;
}

export function TranscriptView({
  episode,
  currentTimeSec,
  onSeekTo,
}: TranscriptViewProps) {
  const [copied, setCopied] = useState(false);

  if (!episode) {
    return (
      <section
        aria-label="Interactive transcript"
        className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#131926] p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Interactive Transcript
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          Once your podcast is generated, the complete dialogue between Host 1 (Rajesh) and Host 2 (Ananya) will appear here with clickable timestamps and one-click copy.
        </p>
      </section>
    );
  }

  const activeIndex = findActiveSegmentIndex(episode.transcript, currentTimeSec);

  async function handleCopyTranscript() {
    if (!episode) return;
    const text = formatTranscriptForCopy(
      episode.title,
      episode.language,
      episode.style,
      episode.transcript
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  }

  return (
    <section
      aria-label="Interactive transcript"
      className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#131926] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Interactive Transcript
        </h2>

        <button
          type="button"
          onClick={() => void handleCopyTranscript()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D121D] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-500" />
              <span>Copied Full Transcript</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Full Transcript</span>
            </>
          )}
        </button>
      </div>

      <div
        className="max-h-[430px] overflow-y-auto pr-1 space-y-2.5"
        data-testid="transcript-segments"
      >
        {episode.transcript.map((seg, idx) => {
          const isActive = idx === activeIndex;
          const isHost1 = seg.speaker === 'Host 1';
          const avatarSrc = isHost1
            ? '/src/assets/images/host_male_avatar_1797421989748.jpg'
            : '/src/assets/images/host_female_avatar_1797421987672.jpg';

          return (
            <button
              key={seg.id}
              type="button"
              onClick={() => onSeekTo(seg.startTimeSec)}
              className={`w-full text-left flex items-start gap-3 rounded-xl border p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isActive
                  ? 'border-indigo-500/50 bg-indigo-50/70 dark:bg-[#1E253A]'
                  : 'border-transparent hover:border-slate-200 dark:hover:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#0D121D]'
              }`}
            >
              <img
                src={avatarSrc}
                alt={`${seg.speaker} ${seg.hostName}`}
                referrerPolicy="no-referrer"
                className="h-8 w-8 shrink-0 rounded-full object-cover mt-0.5"
              />

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {seg.speaker} ({seg.hostName})
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {isActive && (
                      <AudioLines className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                    )}
                    <span>{formatTimecode(seg.startTimeSec)}</span>
                  </span>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {seg.text}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
