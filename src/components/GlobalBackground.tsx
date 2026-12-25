import { useRoute } from '../router';

/**
 * Fixed light-theme full-page background built from inline SVG/CSS.
 * Uses CSS variable --clinic-bg-photo so src/assets/clinic-bg.jpg can replace
 * the SVG illustration later without editing code.
 */
export function GlobalBackground() {
  const { pathname } = useRoute();
  const isHome = pathname === '/';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden"
    >
      {/* Base soft teal-to-white gradient (overridable via --clinic-bg-photo) */}
      <div className="kshana-global-bg absolute inset-0" />

      {/* Subtle inline SVG medical pattern (plus signs, pulse lines, clock outlines) */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.065]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="kshana-med-pattern"
            width="160"
            height="160"
            patternUnits="userSpaceOnUse"
          >
            {/* Plus sign */}
            <path
              d="M28 18V38M18 28H38"
              stroke="#0F766E"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {/* Small clock outline */}
            <circle
              cx="118"
              cy="34"
              r="14"
              fill="none"
              stroke="#0F766E"
              strokeWidth="2"
            />
            <path
              d="M118 26V34L124 38"
              fill="none"
              stroke="#0F766E"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Heartbeat line */}
            <path
              d="M14 114H36L43 98L53 128L62 104L68 114H92"
              fill="none"
              stroke="#059669"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Small plus sign */}
            <path
              d="M126 108V124M118 116H134"
              stroke="#059669"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#kshana-med-pattern)" />
      </svg>

      {/* Subtle clinic waiting-area illustration on the home hero right side (desktop only) */}
      {isHome && (
        <svg
          viewBox="0 0 640 480"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute right-0 bottom-0 hidden h-[68vh] max-h-[560px] w-auto opacity-[0.22] lg:block"
        >
          {/* Wall queue display screen */}
          <rect x="330" y="72" width="180" height="108" rx="14" fill="#CCFBF1" stroke="#0F766E" strokeWidth="3" />
          <rect x="348" y="92" width="76" height="14" rx="4" fill="#0F766E" fillOpacity="0.45" />
          <rect x="348" y="118" width="142" height="10" rx="3" fill="#0F766E" fillOpacity="0.22" />
          <rect x="348" y="138" width="112" height="10" rx="3" fill="#0F766E" fillOpacity="0.22" />
          <rect x="442" y="90" width="48" height="20" rx="5" fill="#10B981" fillOpacity="0.5" />

          {/* Reception desk */}
          <path d="M260 288H560V390H260V288Z" fill="#E6FFFA" stroke="#0F766E" strokeWidth="3" />
          <rect x="246" y="274" width="328" height="18" rx="6" fill="#0F766E" fillOpacity="0.28" stroke="#0F766E" strokeWidth="2.5" />
          {/* Monitor on desk */}
          <rect x="380" y="232" width="58" height="36" rx="5" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2.5" />
          <path d="M402 268V274M416 268V274" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round" />

          {/* Waiting area chairs row */}
          {[72, 152, 232].map((x) => (
            <g key={x} transform={`translate(${x}, 318)`}>
              <rect x="0" y="0" width="58" height="44" rx="10" fill="#CCFBF1" stroke="#0F766E" strokeWidth="2.5" />
              <rect x="-4" y="42" width="66" height="16" rx="6" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2.5" />
              <line x1="8" y1="58" x2="8" y2="82" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="50" y1="58" x2="50" y2="82" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          ))}

          {/* Floor line */}
          <line x1="40" y1="400" x2="600" y2="400" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.45" />
        </svg>
      )}

      {/* White ~85% readability overlay behind content */}
      <div className="absolute inset-0 bg-white/85" />
    </div>
  );
}
