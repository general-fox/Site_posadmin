/** Move one highlight between the navigation and contact links. */
export function followHeaderLink(bar: HTMLElement, marker: HTMLElement) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const events = new AbortController();
  let selected: HTMLElement | null = null;
  let left = 0;
  let width = 0;
  let motion: Animation | undefined;
  let interacted = false;

  function place(animate: boolean) {
    const requested = bar.querySelector<HTMLElement>("[data-highlighted]");
    // Section links live in the disclosure on small screens. The logo is their resting position.
    const target = requested?.offsetWidth ? requested : bar.querySelector<HTMLElement>('[data-header-item="home"]');
    if (!target || !(target.offsetParent instanceof HTMLElement)) {
      motion?.cancel();
      delete bar.dataset.movingHighlight;
      selected = null;
      return;
    }
    const barLeft = bar.getBoundingClientRect().left;
    const inset = 3;
    // Layout dimensions stay stable while a contact link plays its scale-in entrance.
    const nextLeft = target.offsetParent.getBoundingClientRect().left - barLeft + target.offsetLeft + inset;
    const nextWidth = target.offsetWidth - inset * 2;
    if (selected === target && left === nextLeft && width === nextWidth) return;

    // During rapid pointer travel, start at the currently painted location.
    const previous = selected && selected !== target && animate && interacted && !reduced.matches
      ? marker.getBoundingClientRect() : null;
    motion?.cancel();
    selected = target;
    left = nextLeft;
    width = nextWidth;
    const transform = `translateX(${left}px)`;
    marker.style.width = `${width}px`;
    marker.style.transform = transform;
    if (interacted) bar.dataset.movingHighlight = "";
    if (previous && typeof marker.animate === "function") {
      motion = marker.animate([
        { transform: `translateX(${previous.left - barLeft}px)`, width: `${previous.width}px` },
        { transform, width: `${width}px` },
      ], { duration: 215, easing: "cubic-bezier(.22,.7,.24,1)" });
    }
  }

  const remeasure = () => place(false);
  const observeSelection = new MutationObserver(() => place(true));
  observeSelection.observe(bar, { subtree: true, attributes: true, attributeFilter: ["data-highlighted"] });
  const observeSize = new ResizeObserver(remeasure);
  observeSize.observe(bar);
  bar.querySelectorAll("[data-header-item]").forEach(link => observeSize.observe(link));
  for (const event of ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"]) {
    window.addEventListener(event, () => { interacted = true; }, { capture: true, passive: true, once: true, signal: events.signal });
  }
  reduced.addEventListener("change", () => { motion?.cancel(); }, { signal: events.signal });
  remeasure();
  return () => {
    events.abort();
    motion?.cancel();
    observeSelection.disconnect();
    observeSize.disconnect();
    delete bar.dataset.movingHighlight;
  };
}
