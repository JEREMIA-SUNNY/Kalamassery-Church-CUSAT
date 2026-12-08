/** Sunset-over-hills scene with a cross, drawn in SVG so no image is needed. */
export function HeroArt({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1200 400"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e1638" />
          <stop offset="0.45" stopColor="#4a2c6e" />
          <stop offset="0.75" stopColor="#b5577a" />
          <stop offset="1" stopColor="#f0a35e" />
        </linearGradient>
        <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff6d8" />
          <stop offset="0.25" stopColor="#ffd27a" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ff9f5a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1e1638" stopOpacity="0.92" />
          <stop offset="0.55" stopColor="#1e1638" stopOpacity="0.45" />
          <stop offset="1" stopColor="#1e1638" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1200" height="400" fill="url(#sky)" />
      <circle cx="930" cy="250" r="140" fill="url(#sun)" />
      <path d="M0 300 Q 200 230 380 280 T 760 260 T 1200 250 V400 H0Z" fill="#6b3a6e" opacity="0.55" />
      <path d="M0 330 Q 260 270 520 320 T 1000 300 T 1200 310 V400 H0Z" fill="#3e2350" opacity="0.85" />
      <path d="M640 400 Q 760 300 860 262 Q 930 240 990 268 Q 1080 300 1200 340 V400Z" fill="#1d1230" />
      <g fill="#140c22">
        <rect x="921" y="112" width="12" height="152" rx="2" />
        <rect x="889" y="146" width="76" height="11" rx="2" />
      </g>
      <rect width="1200" height="400" fill="url(#shade)" />
    </svg>
  );
}

export function PrayingHands({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3c-.8 0-1.4.7-1.4 1.6v6.2L7.2 16c-.5.8-.4 1.8.3 2.4L10 21h2" />
      <path d="M12 3c.8 0 1.4.7 1.4 1.6v6.2l3.4 5.2c.5.8.4 1.8-.3 2.4L14 21h-2" />
      <path d="M10.6 10.8 8.4 8.6M13.4 10.8l2.2-2.2" />
    </svg>
  );
}
