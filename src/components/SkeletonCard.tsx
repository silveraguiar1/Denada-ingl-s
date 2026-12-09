import React from "react";

export const FeedbackSkeleton: React.FC = () => (
  <div className="space-y-6 animate-page-enter" aria-busy="true" aria-label="Gerando feedback">
    <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 space-y-3">
      <div className="h-4 w-44 rounded-lg skeleton-shimmer" />
      <div className="h-5 w-4/5 rounded-lg skeleton-shimmer" />
    </div>

    <div className="grid grid-cols-3 gap-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 flex flex-col items-center gap-3"
        >
          <div className="w-20 h-20 rounded-full skeleton-shimmer" />
          <div className="h-4 w-20 rounded-lg skeleton-shimmer" />
        </div>
      ))}
    </div>

    {[0, 1].map((i) => (
      <div
        key={i}
        className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 space-y-3"
      >
        <div className="h-4 w-32 rounded-lg skeleton-shimmer" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="h-20 rounded-xl skeleton-shimmer" />
          <div className="h-20 rounded-xl skeleton-shimmer" />
        </div>
        <div className="h-4 w-3/4 rounded-lg skeleton-shimmer" />
      </div>
    ))}
  </div>
);

export const BlockSkeleton: React.FC<{ lines?: number; label?: string }> = ({
  lines = 3,
  label = "Preparando resposta...",
}) => (
  <div
    className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-4 space-y-3 animate-page-enter"
    aria-busy="true"
  >
    <p className="text-sm font-medium text-amber-300/90">{label}</p>
    <div className="space-y-2.5">
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={`h-4 rounded-lg skeleton-shimmer ${
            idx === lines - 1 ? "w-2/3" : "w-full"
          }`}
        />
      ))}
    </div>
  </div>
);
