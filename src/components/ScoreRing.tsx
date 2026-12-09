import React, { useEffect, useState } from "react";

interface ScoreRingProps {
  label: string;
  score: number;
  max?: number;
}

export const ScoreRing: React.FC<ScoreRingProps> = ({ label, score, max = 5 }) => {
  const clamped = Math.max(0, Math.min(max, score));
  const [animatedRatio, setAnimatedRatio] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setAnimatedRatio(clamped / max);
    }, 80);
    return () => window.clearTimeout(id);
  }, [clamped, max]);

  const size = 88;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - animatedRatio);

  const strokeColor =
    clamped >= 4 ? "#10B981" : clamped >= 3 ? "#F59E0B" : "#F97316";

  return (
    <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-4 flex flex-col items-center justify-center text-center shadow-[0_10px_30px_-18px_rgba(0,0,0,0.75)]">
      <div className="relative w-[88px] h-[88px] flex items-center justify-center">
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.16, 1, 0.3, 1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-baseline justify-center gap-0.5 pt-7">
          <span className="text-2xl font-bold font-mono-num text-[#F2EDE4]">
            {clamped}
          </span>
          <span className="text-sm font-mono-num text-[#9AA6AC]">/{max}</span>
        </div>
      </div>
      <p className="text-sm font-semibold text-[#D6DEE2] mt-2">{label}</p>
    </div>
  );
};
