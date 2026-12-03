"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";
import styles from "./product-preview-frame.module.css";

export type PreviewPhase = "waiting" | "playing" | "settled";

/** Play the visible demo when its surrounding illustration starts to appear. */
export function ProductPreviewScene({ label, className, children, autoHeight = false, continuous = false }: {
  label: string;
  className: string;
  autoHeight?: boolean;
  continuous?: boolean;
  children: ReactNode | ((phase: PreviewPhase) => ReactNode);
}) {
  const scene = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<PreviewPhase>("waiting");
  const reduced = useHydratedReducedMotion();

  useEffect(() => {
    const root = scene.current;
    if (!root) return;
    if (reduced || window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver !== "function") {
      setPhase("settled");
      return;
    }
    const playbackTarget = root.querySelector<HTMLElement>("[data-preview-playback-target]");
    const visual = root.closest<HTMLElement>("[data-product-visual]");
    const target = playbackTarget ?? root;
    let played = !continuous && root.dataset.previewState === "settled";
    let visible = false;
    let intersects = false;
    let startFrame = 0;
    let entranceTimer = 0;
    let timer = 0;
    const sync = () => {
      window.clearTimeout(entranceTimer);
      const revealState = visual?.dataset.revealState;
      const active = revealState !== "waiting";
      const inView = continuous && played ? intersects : visible;
      if (!active || !inView || document.hidden) {
        cancelAnimationFrame(startFrame);
        startFrame = 0;
        if (continuous && played) setPhase("waiting");
        if (continuous) played = false;
        return;
      }
      if (played || startFrame) return;
      if (revealState === "entering") {
        const start = Number(visual?.dataset.revealStartedAt);
        const delay = start + 140 - performance.now();
        if (delay > 0) {
          entranceTimer = window.setTimeout(sync, Math.ceil(delay));
          return;
        }
      }
      window.clearTimeout(timer);
      startFrame = requestAnimationFrame(() => {
        startFrame = requestAnimationFrame(() => {
          startFrame = 0;
          // A fast scroll can leave the viewport before the observer delivers its next entry.
          const bounds = target.getBoundingClientRect();
          if (!visible || visual?.dataset.revealState === "waiting" || document.hidden ||
            bounds.bottom <= 0 || bounds.top >= document.documentElement.clientHeight) return;
          played = true;
          setPhase("playing");
          if (!continuous) timer = window.setTimeout(() => setPhase("settled"), 6000);
        });
      });
    };
    // On smaller screens a device can be visible before its conversation is readable.
    const threshold = playbackTarget ? .65 : .25;
    const visibility = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      intersects = entry.isIntersecting;
      visible = intersects && entry.intersectionRatio >= threshold;
      if (!continuous && !intersects && played) {
        // Reset before re-entry so the visible preview never jumps back to its first frame.
        played = false;
        window.clearTimeout(timer);
        setPhase("waiting");
      }
      sync();
    }, { threshold: [0, threshold] });
    visibility.observe(target);
    const entrance = new MutationObserver(sync);
    if (visual) entrance.observe(visual, { attributeFilter: ["data-reveal-state", "data-reveal-started-at"] });
    const onVisibilityChange = () => {
      if (!continuous && document.hidden && played) {
        window.clearTimeout(timer);
        setPhase("settled");
      }
      sync();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelAnimationFrame(startFrame);
      window.clearTimeout(entranceTimer);
      window.clearTimeout(timer);
      entrance.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [continuous, reduced]);

  return <figure ref={scene} className={autoHeight ? `${styles.preview} ${styles.autoHeight}` : styles.preview} aria-label={label} data-preview-state={phase}>
    <div className={className}>
      {typeof children === "function" ? children(phase) : children}
    </div>
  </figure>;
}

export function ProductBrowserChrome({ title }: { title: string }) {
  return <div className={styles.chrome} aria-hidden="true">
    <span className={styles.lights}><i /><i /><i /></span>
    <span className={styles.title}>{title}</span>
    <span className={styles.windowIcon} />
  </div>;
}

export function ProductPreviewFrame({ title, label, children, device = "browser", continuous = false }: {
  title: string;
  label: string;
  children: ReactNode | ((phase: PreviewPhase) => ReactNode);
  device?: "browser" | "tablet";
  continuous?: boolean;
}) {
  return <ProductPreviewScene label={label} className={device === "tablet" ? styles.tablet : styles.window} continuous={continuous}>
    {(phase) => <>
      {device === "browser" && <ProductBrowserChrome title={title} />}
      <div className={styles.screen}>{typeof children === "function" ? children(phase) : children}</div>
    </>}
  </ProductPreviewScene>;
}
