import type { ScoreLevel } from "@exposure-radar/core";

interface ScoreRingProps {
  value: number | null;
  level: ScoreLevel;
  label: string;
  size?: number;
}

const RADIUS = 72;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ScoreRing({ value, level, label, size = 204 }: ScoreRingProps) {
  const progress = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div
      className={`score-ring score-level-${level}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`风险指数 ${value ?? "无法评估"} / 100，${label}`}
    >
      <svg viewBox="0 0 180 180" aria-hidden="true">
        <circle className="score-ring-outer" cx="90" cy="90" r="85" />
        <circle className="score-ring-track" cx="90" cy="90" r={RADIUS} />
        <circle
          className="score-ring-progress"
          cx="90"
          cy="90"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress / 100)}
        />
      </svg>
      <div className="score-ring-center">
        <span className="score-number mono">{value ?? "—"}</span>
        <span className="score-denom">{value === null ? "无法评估" : "/ 100"}</span>
      </div>
    </div>
  );
}
