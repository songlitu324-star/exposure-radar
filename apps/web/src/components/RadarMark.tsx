import { useId } from "react";

interface RadarMarkProps {
  size?: number;
  className?: string;
  spin?: boolean;
}

export function RadarMark({ size = 36, className = "", spin = true }: RadarMarkProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      className={`radar-mark ${className}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={`${id}-beam`}
          x1="32"
          y1="32"
          x2="54"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#2DD4BF" stopOpacity="0" />
          <stop offset="1" stopColor="#2DD4BF" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="#0B1526"
        stroke="rgba(94, 234, 212, 0.28)"
      />
      <circle cx="32" cy="32" r="23" fill={`url(#${id}-glow)`} />
      <circle cx="32" cy="32" r="22" fill="none" stroke="rgba(148, 163, 184, 0.3)" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="14" fill="none" stroke="rgba(148, 163, 184, 0.22)" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="6" fill="none" stroke="rgba(45, 212, 191, 0.42)" strokeWidth="1.2" />
      <line x1="32" y1="10" x2="32" y2="54" stroke="rgba(148, 163, 184, 0.12)" strokeWidth="1" />
      <line x1="10" y1="32" x2="54" y2="32" stroke="rgba(148, 163, 184, 0.12)" strokeWidth="1" />
      <g className={spin ? "radar-mark-sweep" : undefined} style={{ transformOrigin: "32px 32px" }}>
        <path d="M32 32 L54 32 A22 22 0 0 0 47.2 16.3 Z" fill={`url(#${id}-beam)`} />
        <line x1="32" y1="32" x2="54" y2="32" stroke="#5EEAD4" strokeWidth="1.4" strokeLinecap="round" />
      </g>
      <circle cx="43" cy="23" r="2" fill="#5EEAD4" />
      <circle cx="24" cy="41" r="1.5" fill="#60A5FA" opacity="0.9" />
      <circle cx="32" cy="32" r="2.4" fill="#5EEAD4" />
    </svg>
  );
}
