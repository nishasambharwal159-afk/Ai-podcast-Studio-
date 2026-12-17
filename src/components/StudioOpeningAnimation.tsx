import { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo.tsx';

interface StudioOpeningAnimationProps {
  onComplete?: () => void;
}

const WAVE_BAR_DELAYS = ['0ms', '90ms', '180ms', '270ms', '180ms', '90ms', '0ms'];
const WAVE_BAR_HEIGHTS = [18, 28, 38, 44, 38, 28, 18];

export function StudioOpeningAnimation({ onComplete }: StudioOpeningAnimationProps) {
  const [phase, setPhase] = useState<'active' | 'exiting' | 'done'>(() => {
    if (typeof window !== 'undefined') {
      if (new URLSearchParams(window.location.search).get('autostart') === '1') {
        return 'done';
      }
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return 'done';
      }
    }
    return 'active';
  });

  useEffect(() => {
    if (phase === 'done') {
      onComplete?.();
      return;
    }

    const exitTimer = window.setTimeout(() => {
      setPhase('exiting');
    }, 800);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, 1150);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'done') {
    return null;
  }

  return (
    <div
      role="presentation"
      aria-hidden="true"
      onClick={() => {
        setPhase('done');
        onComplete?.();
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-50 dark:bg-[#070A14] transition-[opacity,transform] duration-400 ease-out ${
        phase === 'exiting'
          ? 'opacity-0 scale-[1.02] pointer-events-none'
          : 'opacity-100 scale-100'
      }`}
    >
      <div className="flex flex-col items-center gap-5 px-6 text-center">
        <div className="relative flex items-center justify-center animate-studio-rise">
          <span className="absolute -inset-2 rounded-3xl border border-violet-500/35 animate-studio-ring" />
          <BrandLogo size="lg" showWordmark={false} />
        </div>

        <div
          className="flex h-10 items-center gap-1.5 animate-studio-rise"
          style={{ animationDelay: '80ms' }}
        >
          {WAVE_BAR_DELAYS.map((delay, idx) => (
            <span
              key={idx}
              className="w-1.5 rounded-full bg-gradient-to-t from-violet-600 via-blue-500 to-cyan-400 animate-studio-eq"
              style={{
                height: `${WAVE_BAR_HEIGHTS[idx]}px`,
                animationDelay: delay,
              }}
            />
          ))}
        </div>

        <div className="space-y-1 animate-studio-rise" style={{ animationDelay: '140ms' }}>
          <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Podcast Studio
          </p>
          <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            Learn Anything. Understand Everything.
          </p>
        </div>
      </div>
    </div>
  );
}
