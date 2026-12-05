let cancelActiveDisclosureScroll: (() => void) | undefined;

// Measure the fully laid-out answer, even while its outer clip is still opening.
function readingTarget(details: HTMLDetailsElement, body: HTMLElement, origin: number) {
  const summary = details.querySelector(":scope > summary");
  if (!summary || !details.open || !details.isConnected) return;
  const viewport = window.visualViewport;
  const viewportTop = viewport?.offsetTop ?? 0;
  const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight);
  const header = document.querySelector(".site-header")?.getBoundingClientRect();
  const bar = details.closest("#pricing, #it-pricing")
    ? document.querySelector("[data-calculation-bar]")?.getBoundingClientRect() : null;
  const top = Math.max(viewportTop, header?.bottom ?? 0) + 16;
  const bottom = (bar && bar.height > 0 && bar.bottom > viewportTop
    ? Math.min(viewportBottom, bar.top) : viewportBottom) - 12;
  if (bottom <= top) return;

  // Exclusive About answers above this one are still taking up space as they close.
  // Aim for their final layout now, rather than scrolling down and then back up.
  let closingSpace = 0;
  for (const sibling of details.parentElement?.children ?? []) {
    if (sibling === details) break;
    if (sibling.matches('details[data-answer-motion="closing"]')) {
      closingSpace += sibling.querySelector(":scope > [data-answer-clip]")?.getBoundingClientRect().height ?? 0;
    }
  }
  const summaryTop = summary.getBoundingClientRect().top + window.scrollY - closingSpace;
  const answerBottom = body.getBoundingClientRect().bottom + window.scrollY - closingSpace;
  const start = summaryTop - top;
  const end = answerBottom - bottom;
  // Keep the original reading position when the whole answer already fits.
  // Long answers start below the header; a closing sibling may require moving up.
  const target = end > start ? start : Math.min(start, Math.max(end, origin));
  const maximum = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return Math.max(0, Math.min(target, maximum));
}

/** Mobile callers opt in; assist only this activation and yield to the next user gesture. */
export function prepareDisclosureScroll(details: HTMLDetailsElement, body: HTMLElement) {
  cancelActiveDisclosureScroll?.();
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (preference.matches || details.closest("dialog")) return;

  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };
  const origin = window.scrollY;
  const initialWidth = window.innerWidth;
  const rootStyle = document.documentElement.style;
  let restoreAnchoring: (() => void) | undefined;
  let frame = 0;
  let started = false;
  const cancel = () => {
    controller.abort();
    cancelAnimationFrame(frame);
    restoreAnchoring?.();
    restoreAnchoring = undefined;
    if (cancelActiveDisclosureScroll === cancel) cancelActiveDisclosureScroll = undefined;
  };
  cancelActiveDisclosureScroll = cancel;

  for (const event of ["wheel", "touchstart", "pointerdown", "pagehide", "popstate", "hashchange", "orientationchange"]) {
    window.addEventListener(event, cancel, options);
  }
  window.addEventListener("keydown", event => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", " ", "Tab", "Escape"].includes(event.key)) cancel();
  }, options);
  window.addEventListener("focusin", event => {
    const summary = details.querySelector(":scope > summary");
    if (!(event.target instanceof Node) || !summary?.contains(event.target)) cancel();
  }, options);
  window.addEventListener("resize", () => {
    // Mobile browser chrome changes height during our scroll; it is not user input.
    if (Math.abs(window.innerWidth - initialWidth) > 1) cancel();
  }, options);
  preference.addEventListener("change", cancel, options);

  function whileOpening(duration: number) {
    if (controller.signal.aborted || started) return;
    started = true;
    const anchoring = rootStyle.getPropertyValue("overflow-anchor");
    const priority = rootStyle.getPropertyPriority("overflow-anchor");
    rootStyle.setProperty("overflow-anchor", "none");
    restoreAnchoring = () => {
      if (anchoring) rootStyle.setProperty("overflow-anchor", anchoring, priority);
      else rootStyle.removeProperty("overflow-anchor");
    };

    const start = performance.now();
    // A small tail covers the final layout frame after expansion completes.
    const scrollDuration = Math.max(1, duration) + 120;
    const step = (now: number) => {
      if (controller.signal.aborted) return;
      const target = readingTarget(details, body, origin);
      if (target === undefined) { cancel(); return; }
      const progress = Math.min(1, Math.max(0, (now - start) / scrollDuration));
      const eased = (1 - Math.cos(Math.PI * progress)) / 2;
      const next = origin + (target - origin) * eased;
      if (Math.abs(next - window.scrollY) > .5) window.scrollTo({ top: next, behavior: "instant" });
      if (progress < 1) frame = requestAnimationFrame(step);
      else cancel();
    };
    frame = requestAnimationFrame(step);
  }
  return { whileOpening, cancel };
}
