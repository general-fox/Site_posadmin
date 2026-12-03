"use client";

import { useLayoutEffect, useRef } from "react";
import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

// The card's scroll keyframes reach their fully visible pose at 35%.
const cardFullyVisible = .35;

export function useProductShowcase() {
  const gallery = useRef<HTMLDivElement>(null);
  const reduced = useHydratedReducedMotion();

  useLayoutEffect(() => {
    const root = gallery.current;
    if (!root || reduced ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const scrollFallback = !CSS.supports("view-timeline-name: --product-view") ||
      !CSS.supports("animation-range: entry exit");
    const steps = Array.from(root.querySelectorAll<HTMLElement>("[data-product-step]"));
    const cards = scrollFallback ? Array.from(root.querySelectorAll<HTMLElement>("[data-product-card]")) : [];
    const header = document.querySelector<HTMLElement>(".site-header");
    let frame = 0;

    const update = () => {
      frame = 0;
      const viewport = document.documentElement.clientHeight;
      const inset = header?.offsetHeight ?? 0;
      const positions = steps.map(step => {
        const { top, height } = step.getBoundingClientRect();
        return Math.max(0, Math.min(1, (viewport - top) / (viewport - inset + height)));
      });
      steps.forEach((step, index) => {
        const progress = positions[index];
        const state = progress >= cardFullyVisible ? "settled" : "waiting";
        if (step.dataset.revealState !== state) step.dataset.revealState = state;
        // Seek the same CSS animation where the browser has no view timeline.
        cards[index]?.style.setProperty("--product-scroll-delay", `${-progress}s`);
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    if (scrollFallback) root.setAttribute("data-scroll-fallback", "");
    update();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    observer?.observe(root.closest("main") ?? root);
    steps.forEach(step => observer?.observe(step));
    if (header) observer?.observe(header);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      root.removeAttribute("data-scroll-fallback");
      cards.forEach(card => card.style.removeProperty("--product-scroll-delay"));
    };
  }, [reduced]);

  return gallery;
}
