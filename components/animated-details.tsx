"use client";

import { Children, cloneElement, isValidElement, useEffect, useImperativeHandle, useRef, type ComponentPropsWithRef, type ReactNode } from "react";
import { prepareDisclosureScroll } from "@/lib/scroll-to-panel";
import { RevealLines } from "./marketing-ui";
import styles from "./animated-details.module.css";

type Props = ComponentPropsWithRef<"details"> & {
  mobileScrollAssist?: boolean;
  clipClassName?: string;
  bodyClassName?: string;
  motion?: "disclosure" | "panel";
};
type ContentProps = {
  children?: ReactNode;
  className?: string;
  "data-answer-item"?: string;
  "data-answer-link"?: string;
};
const closePanel = new WeakMap<HTMLDetailsElement, () => void>();
const openDuration = 400;
const closeDuration = 370;
const heightEasing = "cubic-bezier(.36,0,.64,1)";
const mobileHeightEasing = "cubic-bezier(.38,.06,.24,1)";

export function closeAnimatedDetails(details: HTMLDetailsElement) {
  const close = closePanel.get(details);
  if (close) close();
  else details.open = false;
}

function prepareContent(content: ReactNode): ReactNode {
  return Children.map(content, child => {
    if (typeof child === "string" || typeof child === "number") return <RevealLines>{child}</RevealLines>;
    if (!isValidElement<ContentProps>(child) || child.props.className?.includes("sr-only") ||
      child.props["data-answer-item"] !== undefined || child.props["data-answer-link"] !== undefined) return child;
    if (typeof child.type === "string" && /^(input|textarea|select|button|code|svg)$/.test(child.type)) {
      return cloneElement(child, { "data-answer-item": "" });
    }
    return child.props.children ? cloneElement(child, {}, prepareContent(child.props.children)) : child;
  });
}

// Adjacent words in different inline elements still belong to the same visual line.
function numberLines(body: HTMLElement) {
  const units = Array.from(body.querySelectorAll<HTMLElement>("[data-reveal-line-word], [data-answer-link], [data-answer-item]"))
    .map(node => ({ node, top: node.getBoundingClientRect().top }))
    .sort((a, b) => a.top - b.top);
  let previous = -Infinity;
  let line = -1;
  for (const { node, top } of units) {
    if (top - previous > 4) { previous = top; line++; }
    node.style.setProperty("--answer-line", String(line));
  }
}

function layoutHeight(node: HTMLElement) {
  return Number.parseFloat(getComputedStyle(node).height) || 0;
}

function panelFrames(from: number, target: number, opacity: string, open: boolean): Keyframe[] {
  const fadePoint = open ? .2 : .6;
  return [
    { height: `${from}px`, opacity },
    { height: `${from + (target - from) * fadePoint}px`, opacity: open ? 1 : opacity, offset: fadePoint },
    { height: `${target}px`, opacity: open ? 1 : 0 },
  ];
}

/** Animated on activation; native details and their form contents work before hydration. */
export function AnimatedDetails({ ref, children, mobileScrollAssist = false, clipClassName, bodyClassName, motion = "disclosure", name, ...props }: Props) {
  const element = useRef<HTMLDetailsElement>(null);
  const isPanel = motion === "panel";
  useImperativeHandle(ref, () => element.current!, []);
  useEffect(() => {
    const details = element.current!;
    const clip = details.querySelector<HTMLElement>(":scope > [data-answer-clip]")!;
    const body = clip.firstElementChild as HTMLElement;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = mobileScrollAssist ? window.matchMedia("(max-width: 767px)") : null;
    let expansion: Animation | null = null;
    let fade: Animation | null = null;
    let resize: ResizeObserver | null = null;
    let readingScroll: ReturnType<typeof prepareDisclosureScroll>;

    function stop() {
      resize?.disconnect();
      expansion?.cancel();
      fade?.cancel();
      expansion = fade = null;
    }
    function move(open: boolean) {
      const softMobile = mobile?.matches === true;
      const canAnimate = !preference.matches && typeof clip.animate === "function";
      const wasOpen = details.open;
      const from = wasOpen ? layoutHeight(clip) : 0;
      const opacity = (isPanel || softMobile) && !wasOpen ? "0" : getComputedStyle(isPanel ? clip : body).opacity;
      const restoreAnswer = !isPanel && open && details.dataset.answerMotion === "closing" && details.hasAttribute("data-answer-lines");
      stop();
      readingScroll?.cancel();
      readingScroll = open && softMobile && canAnimate ? prepareDisclosureScroll(details, body) : undefined;
      if (open) {
        if (name) {
          for (const sibling of document.querySelectorAll<HTMLDetailsElement>("details[open][name]")) {
            if (sibling !== details && sibling.getAttribute("name") === name) closeAnimatedDetails(sibling);
          }
          details.setAttribute("name", name);
        }
        details.open = true;
        if (!restoreAnswer) delete details.dataset.answerLines;
      } else if (name) {
        // Keep the outgoing content rendered while its exclusive sibling opens.
        details.removeAttribute("name");
      }
      details.dataset.answerMotion = open ? "opening" : "closing";
      clip.inert = !open;

      const finish = (animateLines: boolean) => {
        stop();
        if (open) {
          if (!isPanel && !softMobile && animateLines && !restoreAnswer && !preference.matches) {
            numberLines(body);
            details.dataset.answerLines = "";
          }
        } else {
          details.open = false;
          if (name) details.setAttribute("name", name);
          delete details.dataset.answerLines;
        }
        delete details.dataset.answerMotion;
        clip.inert = false;
      };
      if (!canAnimate) { finish(false); return; }
      if (softMobile && open && !restoreAnswer) {
        numberLines(body);
        details.dataset.answerLines = "";
      }
      const duration = softMobile ? (open ? 800 : 430) : (open ? openDuration : closeDuration);
      const easing = softMobile ? mobileHeightEasing : heightEasing;
      let target = open ? layoutHeight(body) : 0;
      const frames = () => isPanel ? panelFrames(from, target, opacity, open)
        : [{ height: `${from}px` }, { height: `${target}px` }];
      expansion = clip.animate(frames(), { duration, easing, fill: "both" });
      const current = expansion;
      expansion.onfinish = () => { if (expansion === current) finish(true); };
      if (softMobile) fade = body.animate([{ opacity }, { opacity: open ? 1 : 0 }], { duration, easing, fill: "both" });
      else if (!isPanel && !open) fade = body.animate([{ opacity }, { opacity: 0 }], { duration, fill: "both" });
      else if (restoreAnswer) fade = body.animate([{ opacity }, { opacity: 1 }], { duration, easing: heightEasing, fill: "both" });
      readingScroll?.whileOpening(duration);
      if (open && typeof ResizeObserver === "function") {
        // Form validation or other content changes can resize the open answer.
        resize = new ResizeObserver(() => {
          const height = layoutHeight(body);
          if (current !== expansion || height === target) return;
          target = height;
          (current.effect as KeyframeEffect).setKeyframes(frames());
        });
        resize.observe(body);
      }
    }
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || !(event.target instanceof Element) ||
        event.target.closest("summary")?.parentElement !== details) return;
      event.preventDefault();
      move(!details.open || details.dataset.answerMotion === "closing");
    };
    const onFocus = (event: FocusEvent) => {
      if (details.dataset.answerMotion === "opening" && event.target instanceof Node && clip.contains(event.target)) {
        expansion?.finish();
      }
    };
    const onPreference = () => { if (preference.matches) expansion?.finish(); };
    closePanel.set(details, () => { if (details.open && details.dataset.answerMotion !== "closing") move(false); });
    details.addEventListener("click", onClick);
    details.addEventListener("focusin", onFocus);
    preference.addEventListener("change", onPreference);
    return () => {
      closePanel.delete(details);
      details.removeEventListener("click", onClick);
      details.removeEventListener("focusin", onFocus);
      preference.removeEventListener("change", onPreference);
      readingScroll?.cancel();
      stop();
    };
  }, [isPanel, mobileScrollAssist, name]);

  const [summary, ...content] = Children.toArray(children);
  return <details {...props} ref={element} name={name} data-mobile-reading={mobileScrollAssist ? "" : undefined}>
    {summary}
    <div className={`${styles.clip} ${clipClassName ?? ""}`} data-answer-clip="">
      <div className={`${styles.body} ${bodyClassName ?? ""}`} data-answer-body="">{isPanel ? content : prepareContent(content)}</div>
    </div>
  </details>;
}
