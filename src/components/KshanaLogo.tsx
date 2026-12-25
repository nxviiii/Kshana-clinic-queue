interface KshanaLogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Inline SVG brand mark: teal-to-emerald gradient rounded square containing
 * a white clock face with a heartbeat/pulse line running through it.
 */
export function KshanaLogoMark({ size = 44, className = '' }: KshanaLogoMarkProps) {
  const gradId = `kshana-logo-grad-${size}`;

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl shadow-lg shadow-teal-500/30 transition-transform duration-200 hover:scale-105 ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Kshana logo"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="18" fill={`url(#${gradId})`} />
        {/* Clock ring */}
        <circle
          cx="32"
          cy="32"
          r="19"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeOpacity="0.95"
        />
        {/* Top clock tick */}
        <line
          x1="32"
          y1="17"
          x2="32"
          y2="20"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Subtle clock hands */}
        <path
          d="M32 23.5V32L37.5 27.5"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.85"
        />
        {/* Pulse / heartbeat line cutting across the clock */}
        <path
          d="M10 34H20L24 26L29.5 41L35 28L38.5 34H54"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function KshanaLogo() {
  return (
    <span className="group inline-flex items-center gap-3 shrink-0">
      <KshanaLogoMark size={44} className="group-hover:scale-105" />
      <span className="flex flex-col leading-none">
        <span className="bg-gradient-to-r from-[#0F766E] to-[#059669] bg-clip-text text-[24px] font-bold tracking-tight text-transparent whitespace-nowrap">
          Kshana
        </span>
        <span className="mt-0.5 text-[11px] font-medium text-slate-500 whitespace-nowrap">
          Know your moment
        </span>
      </span>
    </span>
  );
}
