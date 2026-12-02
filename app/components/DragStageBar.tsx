"use client";

import { useState } from "react";
import { STAGES, STAGE_META, type Stage } from "@/lib/constants";

export default function DragStageBar({
  visible,
  currentStage,
  onDropStage,
}: {
  visible: boolean;
  currentStage?: Stage | string | null;
  onDropStage: (stage: Stage) => void;
}) {
  const [hoverStage, setHoverStage] = useState<Stage | null>(null);

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-fit max-w-[96vw] pointer-events-auto">
      <div className="rounded-2xl border border-zinc-200/90 bg-white/95 backdrop-blur-md shadow-2xl px-3 py-2.5">
        <div className="flex items-center justify-center gap-2 mb-2 px-1">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500 text-center">
            Quick Drop Stage — drop onto any stage or drag toward left/right edge to scroll
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {STAGES.map((stage) => {
            const meta = STAGE_META[stage] ?? STAGE_META["Initial Contact"];
            const isHovered = hoverStage === stage;
            const isSame = currentStage === stage;

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (hoverStage !== stage) setHoverStage(stage);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setHoverStage(stage);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setHoverStage((p) => (p === stage ? null : p));
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setHoverStage(null);
                  onDropStage(stage);
                }}
                className={`flex items-center gap-1.5 shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer select-none ${
                  isHovered
                    ? stage === "Trash"
                      ? "bg-rose-600 text-white border-rose-600 scale-105 shadow-md"
                      : "bg-emerald-600 text-white border-emerald-600 scale-105 shadow-md"
                    : isSame
                    ? "bg-zinc-100 border-zinc-300 text-zinc-400"
                    : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:border-zinc-300"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    isHovered ? "bg-white" : meta.dot
                  }`}
                />
                <span>{stage}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
