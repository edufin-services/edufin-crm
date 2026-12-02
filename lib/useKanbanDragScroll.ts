"use client";

import { useEffect, type RefObject } from "react";

export function useKanbanDragScroll(
  boardRef: RefObject<HTMLDivElement | null>,
  isDragging: boolean
) {
  useEffect(() => {
    if (!isDragging) return;

    const EDGE_ZONE = 150;
    const MIN_SPEED_PX_PER_SEC = 420;
    const MAX_SPEED_PX_PER_SEC = 1650;

    let pointerX: number | null = null;
    let rafId: number | null = null;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(now - lastTime, 48) / 1000;
      lastTime = now;

      const board = boardRef.current;
      if (board && pointerX !== null) {
        const rect = board.getBoundingClientRect();
        const leftEdge = Math.max(rect.left, 0);
        const rightEdge = Math.min(rect.right, window.innerWidth);

        let velocity = 0;
        if (pointerX <= leftEdge + EDGE_ZONE && board.scrollLeft > 0) {
          const ratio = Math.min(1, Math.max(0, (leftEdge + EDGE_ZONE - pointerX) / EDGE_ZONE));
          velocity = -(MIN_SPEED_PX_PER_SEC + ratio * (MAX_SPEED_PX_PER_SEC - MIN_SPEED_PX_PER_SEC));
        } else if (
          pointerX >= rightEdge - EDGE_ZONE &&
          board.scrollLeft < board.scrollWidth - board.clientWidth
        ) {
          const ratio = Math.min(1, Math.max(0, (pointerX - (rightEdge - EDGE_ZONE)) / EDGE_ZONE));
          velocity = MIN_SPEED_PX_PER_SEC + ratio * (MAX_SPEED_PX_PER_SEC - MIN_SPEED_PX_PER_SEC);
        }

        if (velocity !== 0) {
          board.scrollLeft += velocity * dt;
        }
      }

      rafId = requestAnimationFrame(step);
    };

    const handleDragOver = (e: DragEvent) => {
      pointerX = e.clientX;
      if (rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    const stop = () => {
      pointerX = null;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    window.addEventListener("dragover", handleDragOver, true);
    window.addEventListener("drop", stop, true);
    window.addEventListener("dragend", stop, true);

    return () => {
      stop();
      window.removeEventListener("dragover", handleDragOver, true);
      window.removeEventListener("drop", stop, true);
      window.removeEventListener("dragend", stop, true);
    };
  }, [boardRef, isDragging]);
}
