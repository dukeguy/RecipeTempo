interface LogoProps {
  size?: number;
  className?: string;
}

// A kitchen timer whose dial is partway round - the pie wedge is "how much
// time has passed," and the hand points at the edge of it. That's the whole
// app in one glyph: a recipe as a timeline you move through at your own
// pace, not a wall of text you read top to bottom.
export function Logo({ size = 40, className }: LogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="RecipeTempo"
    >
      {/* Timer knob */}
      <rect x="27" y="3" width="10" height="7" rx="2.5" fill="var(--primary)" />
      <rect x="30" y="8" width="4" height="6" fill="var(--primary)" />

      {/* Dial */}
      <circle cx="32" cy="37" r="25" fill="var(--card)" stroke="var(--primary)" strokeWidth="3" />

      {/* Elapsed-time wedge */}
      <path
        d="M 32 37 L 32 13 A 24 24 0 0 1 54.5 49.2 Z"
        fill="var(--accent)"
        opacity="0.85"
      />

      {/* Quarter tick marks */}
      <g stroke="var(--border)" strokeWidth="2" strokeLinecap="round">
        <line x1="32" y1="15" x2="32" y2="19" />
        <line x1="32" y1="55" x2="32" y2="59" />
        <line x1="10" y1="37" x2="14" y2="37" />
        <line x1="50" y1="37" x2="54" y2="37" />
      </g>

      {/* Hand, pointing at the edge of the elapsed wedge */}
      <line
        x1="32"
        y1="37"
        x2="54.5"
        y2="49.2"
        stroke="var(--foreground)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="37" r="3" fill="var(--foreground)" />
    </svg>
  );
}
