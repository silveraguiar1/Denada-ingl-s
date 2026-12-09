import React, { useEffect, useRef, useState } from "react";

interface CategoryOption {
  id: string;
  label: string;
}

interface CategoryScrollerProps {
  options: CategoryOption[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export const CategoryScroller: React.FC<CategoryScrollerProps> = ({
  options,
  selectedId,
  onSelect,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [fadeLeft, setFadeLeft] = useState(false);
  const [fadeRight, setFadeRight] = useState(true);

  const updateEdges = () => {
    const el = scrollRef.current;
    if (!el) return;
    setFadeLeft(el.scrollLeft > 8);
    setFadeRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    updateEdges();
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateEdges);
    ro.observe(el);
    return () => ro.disconnect();
  }, [options.length]);

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        onScroll={updateEdges}
        className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth py-0.5 pr-6"
      >
        {options.map((opt) => {
          const active = selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 active:scale-[0.97] transition ${
                active
                  ? "bg-amber-500 text-slate-950"
                  : "bg-[#161C20] border border-white/10 text-[#C7D0D4] hover:border-white/25"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {fadeLeft && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#0D1114] via-[#0D1114]/80 to-transparent"
        />
      )}
      {fadeRight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#0D1114] via-[#0D1114]/85 to-transparent"
        />
      )}
    </div>
  );
};
