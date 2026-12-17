interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
}

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  subtitle,
}: BrandLogoProps) {
  const iconBox =
    size === 'lg'
      ? 'h-14 w-14 rounded-2xl'
      : size === 'sm'
        ? 'h-8 w-8 rounded-xl'
        : 'h-10 w-10 rounded-xl';

  const svgSize = size === 'lg' ? 32 : size === 'sm' ? 18 : 22;

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative flex shrink-0 items-center justify-center ${iconBox} bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500 text-white shadow-[0_6px_20px_rgba(79,70,229,0.28)]`}
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="2.5"
            y="2.5"
            width="23"
            height="23"
            rx="6"
            stroke="white"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <path
            d="M7 16.5V11.5M10.5 19.5V8.5M14 21V7M17.5 18.5V9.5M21 15.5V12.5"
            stroke="white"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="21" cy="7.5" r="2" fill="#67E8F9" />
        </svg>
      </span>
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap ${
              size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-sm' : 'text-base sm:text-lg'
            }`}
          >
            AI Podcast Studio
          </span>
          {subtitle && (
            <span className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
