import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Captions,
  CheckCircle2,
  Download,
  Film,
  Headphones,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PodcastEpisode } from '../types/podcast.ts';
import {
  findActiveSceneIndex,
  formatTimecode,
  sanitizeFileName,
  splitTextByKeywords,
} from '../utils/podcastUtils.ts';
import {
  getPlaybackPosition,
  savePlaybackPosition,
} from '../utils/podcastStorage.ts';
import {
  loadHostAvatarAssets,
  renderVideoFrame,
  type HostAvatarAssets,
} from '../utils/videoCanvasRenderer.ts';

interface VideoPlayerStageProps {
  episode: PodcastEpisode;
  seekRequestSec: number | null;
  onSeekHandled: () => void;
  onTimeUpdate: (currentTimeSec: number) => void;
  defaultPlaybackRate?: number;
  onListeningProgress?: (deltaSec: number) => void;
  onDownloadRecorded?: () => void;
}

const PLAYBACK_RATES = [0.5, 1, 1.25, 1.5, 2];

export function VideoPlayerStage({
  episode,
  seekRequestSec,
  onSeekHandled,
  onTimeUpdate,
  defaultPlaybackRate = 1,
  onListeningProgress,
  onDownloadRecorded,
}: VideoPlayerStageProps) {
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const lastTrackedTimeRef = useRef<number>(0);
  const avatarsRef = useRef<HostAvatarAssets>({ male: null, female: null });

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(episode.actualDurationSec || 0);
  const [playbackRate, setPlaybackRate] = useState(defaultPlaybackRate);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [audioOnlyMode, setAudioOnlyMode] = useState(false);
  const [showPresenters, setShowPresenters] = useState(
    episode.videoCustomization?.showPresenters ?? true
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [avatarsReady, setAvatarsReady] = useState(false);

  const scenes = episode.scenes || [];
  const videoCustomization = episode.videoCustomization || {
    style: '2d-animation' as const,
    quality: '720p' as const,
    aspectRatio: '16:9' as const,
    showPresenters: true,
  };
  const isPortrait = videoCustomization.aspectRatio === '9:16';

  const audioUrl = useMemo(() => {
    if (!episode.audioBlob) return '';
    return URL.createObjectURL(episode.audioBlob);
  }, [episode.id, episode.audioBlob]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    let mounted = true;
    void loadHostAvatarAssets().then((assets) => {
      if (!mounted) return;
      avatarsRef.current = assets;
      setAvatarsReady((v) => !v);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setShowPresenters(episode.videoCustomization?.showPresenters ?? true);
    const saved = getPlaybackPosition(episode.id);
    setIsPlaying(false);
    setDuration(episode.actualDurationSec || 0);
    const restored =
      saved > 1 && saved < (episode.actualDurationSec || Infinity) - 2 ? saved : 0;
    lastTrackedTimeRef.current = restored;
    setCurrentTime(restored);
    onTimeUpdate(restored);
  }, [episode.id]);

  useEffect(() => {
    setPlaybackRate(defaultPlaybackRate);
  }, [defaultPlaybackRate]);

  useEffect(() => {
    if (seekRequestSec === null || !audioRef.current) return;
    audioRef.current.currentTime = seekRequestSec;
    setCurrentTime(seekRequestSec);
    onTimeUpdate(seekRequestSec);
    if (audioRef.current.paused) {
      void audioRef.current.play().catch(() => {});
    }
    onSeekHandled();
  }, [seekRequestSec]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate, audioUrl]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted, audioUrl]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Draw synchronized animated canvas frame
  useEffect(() => {
    if (audioOnlyMode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const canvasW = isPortrait ? 540 : 960;
    const canvasH = isPortrait ? 960 : 540;
    if (canvas.width !== canvasW || canvas.height !== canvasH) {
      canvas.width = canvasW;
      canvas.height = canvasH;
    }

    const drawAtTime = (t: number) => {
      renderVideoFrame(ctx, {
        width: canvasW,
        height: canvasH,
        currentTimeSec: t,
        title: episode.title,
        scenes,
        transcript: episode.transcript,
        videoCustomization: { ...videoCustomization, showPresenters },
        hostsCount: episode.hosts,
        voiceType: episode.voiceType,
        avatars: avatarsRef.current,
        showSubtitles,
        audioAmplitude: isPlaying ? 0.55 + Math.abs(Math.sin(t * 9)) * 0.45 : 0.15,
      });
    };

    if (!isPlaying) {
      drawAtTime(currentTime);
      return;
    }

    let rafId = 0;
    const tick = () => {
      const liveTime = audioRef.current ? audioRef.current.currentTime : currentTime;
      drawAtTime(liveTime);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    episode.id,
    scenes,
    isPlaying,
    currentTime,
    audioOnlyMode,
    showSubtitles,
    showPresenters,
    videoCustomization.style,
    videoCustomization.aspectRatio,
    avatarsReady,
  ]);

  function togglePlayPause() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }

  function skipBy(deltaSeconds: number) {
    const audio = audioRef.current;
    if (!audio) return;
    const maxDur =
      Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
    const target = Math.max(0, Math.min(maxDur, audio.currentTime + deltaSeconds));
    audio.currentTime = target;
    setCurrentTime(target);
    onTimeUpdate(target);
    savePlaybackPosition(episode.id, target);
  }

  function handleScrub(nextTime: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
    onTimeUpdate(nextTime);
    savePlaybackPosition(episode.id, nextTime);
  }

  function toggleFullscreen() {
    const el = stageContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void el.requestFullscreen?.().catch(() => {});
    }
  }

  function handleDownloadMp4() {
    if (!episode.videoBlob) return;
    const url = URL.createObjectURL(episode.videoBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(episode.title)}.mp4`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onDownloadRecorded?.();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function handleDownloadMp3() {
    if (!episode.audioBlob) return;
    const url = URL.createObjectURL(episode.audioBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(episode.title)}.mp3`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onDownloadRecorded?.();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  const safeDuration = Math.max(duration, 1);
  const activeSceneIdx = Math.max(0, findActiveSceneIndex(scenes, currentTime));
  const activeScene = scenes[activeSceneIdx];

  return (
    <section
      aria-label="Animated learning video player"
      className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#131926] p-4 sm:p-5 space-y-4"
    >
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onLoadedMetadata={() => {
            const audio = audioRef.current;
            if (!audio) return;
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
              setDuration(audio.duration);
            }
            const saved = getPlaybackPosition(episode.id);
            if (saved > 1 && saved < (audio.duration || episode.actualDurationSec) - 2) {
              audio.currentTime = saved;
              setCurrentTime(saved);
            }
            audio.playbackRate = playbackRate;
          }}
          onTimeUpdate={() => {
            const audio = audioRef.current;
            if (!audio) return;
            const t = audio.currentTime;
            const delta = t - lastTrackedTimeRef.current;
            if (delta > 0.2 && delta < 3) {
              onListeningProgress?.(delta);
            }
            lastTrackedTimeRef.current = t;
            setCurrentTime(t);
            onTimeUpdate(t);
            savePlaybackPosition(episode.id, t);
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            savePlaybackPosition(episode.id, 0);
          }}
        />
      )}

      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
            <Film className="h-3.5 w-3.5" />
            <span>
              Animated Learning Video · {videoCustomization.style.replace('-', ' ')} ·{' '}
              {videoCustomization.quality} {videoCustomization.aspectRatio}
            </span>
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
            {episode.title}
          </h2>
        </div>

        {/* Mode Switches: Audio-Only & Presenters */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowPresenters((v) => !v)}
            aria-pressed={showPresenters}
            aria-label="Toggle animated presenters"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              showPresenters
                ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D121D] text-slate-600 dark:text-slate-300'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Presenters</span>
          </button>

          <button
            type="button"
            onClick={() => setAudioOnlyMode((v) => !v)}
            aria-pressed={audioOnlyMode}
            aria-label="Toggle audio-only mode"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              audioOnlyMode
                ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D121D] text-slate-600 dark:text-slate-300'
            }`}
          >
            <Headphones className="h-3.5 w-3.5" />
            <span>{audioOnlyMode ? 'Audio Mode' : 'Audio Only'}</span>
          </button>
        </div>
      </div>

      {/* Stage Viewport (Canvas OR Audio-Only Card) */}
      <div
        ref={stageContainerRef}
        className={`relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#070B16] ${
          isFullscreen ? 'flex flex-col justify-center p-4 bg-black' : ''
        }`}
      >
        {audioOnlyMode ? (
          <div className="p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-4 min-h-[240px] bg-gradient-to-br from-[#141A2E] via-[#0F1526] to-[#1E1938] text-white">
            <div className="flex items-center gap-4">
              {(episode.hosts === 2 || episode.voiceType === 'male') && (
                <img
                  src="/src/assets/images/host_male_avatar_1797421989748.jpg"
                  alt="Rajesh"
                  className={`h-14 w-14 rounded-full object-cover border-2 ${
                    isPlaying ? 'border-indigo-400' : 'border-slate-600'
                  }`}
                />
              )}
              {(episode.hosts === 2 || episode.voiceType === 'female') && (
                <img
                  src="/src/assets/images/host_female_avatar_1797421987672.jpg"
                  alt="Ananya"
                  className={`h-14 w-14 rounded-full object-cover border-2 ${
                    isPlaying ? 'border-pink-400' : 'border-slate-600'
                  }`}
                />
              )}
            </div>
            <div className="space-y-1 max-w-md">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                Audio-Only Lesson Mode
              </p>
              <p className="text-base font-bold">{activeScene?.title || episode.title}</p>
              {activeScene?.subtitle && (
                <p className="text-xs text-slate-300">{activeScene.subtitle}</p>
              )}
            </div>
          </div>
        ) : (
          <div className={`w-full flex justify-center bg-[#060914]`}>
            <canvas
              ref={canvasRef}
              data-testid="video-stage-canvas"
              data-scene-index={activeSceneIdx}
              onClick={togglePlayPause}
              className={`cursor-pointer block ${
                isPortrait
                  ? 'w-full max-w-[340px] aspect-[9/16]'
                  : 'w-full aspect-video'
              }`}
            />
          </div>
        )}
      </div>

      {/* Progress Bar with Scene Chapter Markers */}
      <div className="space-y-1.5">
        <div className="relative flex items-center">
          <input
            type="range"
            aria-label="Video playback progress"
            min={0}
            max={safeDuration}
            step={0.1}
            value={Math.min(currentTime, safeDuration)}
            onChange={(e) => handleScrub(Number(e.target.value))}
            className="w-full h-1.5 cursor-pointer accent-indigo-500 bg-slate-200 dark:bg-slate-800 rounded-lg"
          />
        </div>
        {scenes.length > 1 && (
          <div className="flex items-center gap-0.5 h-1.5" aria-label="Scene timeline segments">
            {scenes.map((sc, idx) => {
              const span = Math.max(0.2, sc.endTimeSec - sc.startTimeSec);
              const pct = Math.max(3, (span / safeDuration) * 100);
              const isPast = currentTime >= sc.endTimeSec;
              const isActive = idx === activeSceneIdx;
              return (
                <button
                  key={sc.id}
                  type="button"
                  title={`${idx + 1}. ${sc.title} (${formatTimecode(sc.startTimeSec)})`}
                  aria-label={`Jump to scene ${idx + 1}: ${sc.title}`}
                  onClick={() => handleScrub(sc.startTimeSec)}
                  style={{ width: `${pct}%` }}
                  className={`h-full rounded-full transition-colors ${
                    isActive
                      ? 'bg-indigo-500'
                      : isPast
                        ? 'bg-indigo-400/50 hover:bg-indigo-400'
                        : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700'
                  }`}
                />
              );
            })}
          </div>
        )}

        {/* Transport Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-white hover:bg-indigo-500 transition-colors"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 translate-x-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => skipBy(-10)}
              aria-label="Backward 10 seconds"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] px-2 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>10</span>
            </button>

            <button
              type="button"
              onClick={() => skipBy(10)}
              aria-label="Forward 10 seconds"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] px-2 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>10</span>
            </button>

            <select
              aria-label="Video playback speed"
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] px-2 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200"
            >
              {PLAYBACK_RATES.map((rate) => (
                <option key={rate} value={rate}>
                  {rate}x
                </option>
              ))}
            </select>

            <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 pl-1">
              {formatTimecode(currentTime)} / {formatTimecode(duration)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setIsMuted((prev) => !prev)}
              aria-label={isMuted || volume === 0 ? 'Unmute video' : 'Mute video'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              aria-label="Video volume"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                if (v > 0 && isMuted) setIsMuted(false);
              }}
              className="w-14 sm:w-16 h-1.5 cursor-pointer accent-indigo-500 bg-slate-200 dark:bg-slate-800 rounded-lg"
            />

            <button
              type="button"
              onClick={() => setShowSubtitles((v) => !v)}
              aria-pressed={showSubtitles}
              aria-label="Toggle subtitles"
              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors ${
                showSubtitles
                  ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D121D] text-slate-600 dark:text-slate-300'
              }`}
            >
              <Captions className="h-3.5 w-3.5" />
              <span>CC</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen video'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D121D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadMp4}
              disabled={!episode.videoBlob}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download MP4</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMp3}
              disabled={!episode.audioBlob}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D121D] px-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>MP3</span>
            </button>
          </div>
        </div>
      </div>

      {/* Synchronized Scene Chapters */}
      {scenes.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Synchronized Lesson Scenes ({scenes.length})
            </span>
            <span>Click any scene to jump</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-0.5">
            {scenes.map((sc, idx) => {
              const active = idx === activeSceneIdx;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleScrub(sc.startTimeSec)}
                  className={`text-left rounded-lg border p-2.5 transition-colors ${
                    active
                      ? 'border-indigo-500 bg-indigo-500/12 dark:bg-[#1D2540]'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    <span className="uppercase">{sc.visualKind.replace('-', ' ')}</span>
                    <span>{formatTimecode(sc.startTimeSec)}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                    {idx + 1}. {sc.title}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Scene Key Concepts & Highlighted Keywords */}
      {activeScene && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Key Concepts on Screen: {activeScene.title}
            </span>
            {activeScene.formulaOrFact && (
              <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-300">
                {activeScene.formulaOrFact}
              </span>
            )}
          </div>

          {activeScene.definitionText && (
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {activeScene.definitionTerm && (
                <strong className="font-semibold text-indigo-600 dark:text-indigo-300">
                  {activeScene.definitionTerm}:{' '}
                </strong>
              )}
              {splitTextByKeywords(activeScene.definitionText, activeScene.keywords).map(
                (tok, idx) =>
                  tok.highlighted ? (
                    <mark
                      key={idx}
                      className="rounded bg-amber-200/80 dark:bg-amber-500/25 px-1 text-slate-900 dark:text-amber-200"
                    >
                      {tok.text}
                    </mark>
                  ) : (
                    <span key={idx}>{tok.text}</span>
                  )
              )}
            </p>
          )}

          {activeScene.keywords.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                Keywords:
              </span>
              {activeScene.keywords.map((kw, i) => (
                <span
                  key={kw}
                  className="font-semibold text-indigo-600 dark:text-indigo-300"
                >
                  {kw}
                  {i < activeScene.keywords.length - 1 ? ' · ' : ''}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Question-Based Step-by-Step Breakdown */}
      {episode.questionAnalysis && episode.questionAnalysis.length > 0 && (
        <div
          className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-4"
          data-testid="question-breakdown-panel"
        >
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Step-by-Step Question Solutions
          </h3>
          {episode.questionAnalysis.map((qa, qIdx) => (
            <div
              key={qIdx}
              className="space-y-2.5 border-t first:border-t-0 border-emerald-200/70 dark:border-emerald-900/50 pt-3 first:pt-0"
            >
              <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                Question {qIdx + 1}: {qa.question}
              </p>

              <ol className="space-y-1.5 pl-4 list-decimal text-xs text-slate-700 dark:text-slate-300">
                {qa.steps.map((step, sIdx) => (
                  <li key={sIdx} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>

              <div className="rounded-lg border border-emerald-300 dark:border-emerald-700/60 bg-white/80 dark:bg-[#0D121D] px-3 py-2 text-xs">
                <span className="font-bold text-emerald-700 dark:text-emerald-300">
                  Final Answer:{' '}
                </span>
                <span className="text-slate-800 dark:text-slate-100">{qa.finalAnswer}</span>
              </div>

              {qa.rememberPoints.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Important Points to Remember
                  </p>
                  <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {qa.rememberPoints.map((pt, pIdx) => (
                      <li key={pIdx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
