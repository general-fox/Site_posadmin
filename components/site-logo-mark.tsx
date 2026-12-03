import { useId, type CSSProperties, type ReactNode } from "react";

const PATHS = [
  "M92.547 14.433V8.70322C92.547 6.76913 90.9997 5.19767 89.0656 5.19767C87.1315 5.19767 85.5843 6.76913 85.5843 8.70322V14.433H83.3359V8.70322C83.3359 5.53614 85.8986 2.94929 89.0656 2.94929C92.2327 2.94929 94.7954 5.53614 94.7954 8.70322V14.433H92.547Z",
  "M81.8778 2.99763V14.433H79.6294V2.99763H81.8778Z",
  "M62.5845 14.4322V7.42157C62.5845 4.95577 64.5669 2.94929 67.0327 2.94929C68.3623 2.94929 69.571 3.52947 70.3687 4.4481C71.1907 3.52947 72.3752 2.94929 73.7048 2.94929C76.1706 2.94929 78.1771 4.95577 78.1771 7.42157V14.4322H75.9289V7.42157C75.9289 6.18867 74.9377 5.19751 73.7048 5.19751C72.4961 5.19751 71.5049 6.18867 71.5049 7.42157V14.4322H69.2567V7.42157C69.2567 6.18867 68.2656 5.19751 67.0327 5.19751C65.8239 5.19751 64.8328 6.18867 64.8328 7.42157V14.4322H62.5845Z",
  "M55.4004 5.19751C53.4664 5.19751 51.9193 6.76886 51.9193 8.70282C51.9193 10.6126 53.4664 12.1839 55.4004 12.1839C57.3343 12.1839 58.8815 10.6126 58.8815 8.70282V4.13384V1.40212V0H61.1297V8.70282C61.1297 11.8697 58.5672 14.4322 55.4004 14.4322C52.2335 14.4322 49.671 11.8697 49.671 8.70282C49.671 5.53596 52.2335 2.94929 55.4004 2.94929V5.19751Z",
  "M48.217 8.70322V14.433H45.9686V13.2484V8.70322C45.9686 6.76913 44.4214 5.19767 42.4873 5.19767C40.5532 5.19767 39.0059 6.76913 39.0059 8.70322C39.0059 10.6131 40.5532 12.1846 42.4873 12.1846V14.433C39.3202 14.433 36.7575 11.8703 36.7575 8.70322C36.7575 5.53614 39.3202 2.94929 42.4873 2.94929C45.6544 2.94929 48.217 5.53614 48.217 8.70322Z",
  "M28.0754 10.734V10.9516C28.0754 11.5319 28.9458 12.644 30.5656 12.644C32.3063 12.644 33.0557 11.6527 33.0557 10.9516C33.0557 10.1055 29.6469 9.83953 28.9941 9.69447C27.3743 9.356 25.827 8.55819 25.827 6.57574C25.827 4.08559 28.2447 2.65919 30.5656 2.65919C32.7414 2.65919 35.3041 4.32735 35.3041 6.57574V6.8175H33.0557V6.57574C33.0557 6.04386 32.0645 4.90758 30.5656 4.90758C28.8974 4.90758 28.0754 5.85045 28.0754 6.57574C28.0754 7.61532 31.3876 7.80873 32.1129 7.95378C33.7085 8.29225 35.3041 9.01754 35.3041 10.9516C35.3041 13.3693 33.0074 14.8924 30.5656 14.8924C28.1963 14.8924 25.827 13.2 25.827 10.9516V10.734H28.0754Z",
  "M22.1247 8.7274C22.1247 6.7933 20.5774 5.24602 18.6433 5.24602C16.7092 5.24602 15.1619 6.7933 15.1619 8.7274C15.1619 10.6615 16.7092 12.2088 18.6433 12.2088C20.5774 12.2088 22.1247 10.6615 22.1247 8.7274ZM24.373 8.7274C24.373 11.8945 21.8104 14.4572 18.6433 14.4572C15.4762 14.4572 12.9135 11.8945 12.9135 8.7274C12.9135 5.56031 15.4762 2.99763 18.6433 2.99763C21.8104 2.99763 24.373 5.56031 24.373 8.7274Z",
  "M5.72936 12.2083C7.66332 12.2083 9.21049 10.6612 9.21049 8.7272C9.21049 6.79324 7.66332 5.24607 5.72936 5.24607C3.81958 5.24607 2.24823 6.79324 2.24823 8.70303V8.7272V13.272V16.0037V17.43H6.68299e-06V8.7272C6.68299e-06 5.56034 2.5625 2.99785 5.72936 2.99785C8.89622 2.99785 11.4587 5.56034 11.4587 8.7272C11.4587 11.8941 8.89622 14.4566 5.72936 14.4566V12.2083Z",
];

const grainSeeds = [41, 9, 65, 87];

function LogoGrain({ children }: { children: ReactNode }) {
  const grainId = `logo-grain-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const grainFrames = Object.fromEntries(grainSeeds.map((seed, index) => [
    `--grain-frame-${index}`, `url(#${grainId}-${seed})`,
  ])) as CSSProperties;

  return <>
    <defs>
      {grainSeeds.map(seed => (
        <filter key={seed} id={`${grainId}-${seed}`} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="10.2" numOctaves="1" seed={seed} result="noise" />
          <feColorMatrix in="noise" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3.6 0 0 0 1.56" result="grain" />
          {/* Fade grain in above half brightness while keeping every letter's original outline. */}
          <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .4252 1.4304 .1444 0 -1" result="highlights" />
          <feComposite in="grain" in2="highlights" operator="in" result="highlightGrain" />
          <feComposite in="highlightGrain" in2="SourceGraphic" operator="atop" />
        </filter>
      ))}
    </defs>
    <g fill="currentColor" style={grainFrames} filter={`url(#${grainId}-${grainSeeds[0]})`}>{children}</g>
  </>;
}

export function SiteLogoMark({ className, withDot = false, grain = false }: {
  className?: string;
  withDot?: boolean;
  grain?: boolean;
}) {
  const width = withDot ? 109 : 94.7954;
  // The dotted mark spans x=0…106.25. Keep its transparent margins equal.
  const minX = withDot ? (106.25 - width) / 2 : 0;
  const mark = PATHS.map((d) => <path key={d.slice(0, 24)} d={d} />);
  if (withDot) mark.push(<circle key="dot" cx="103.35" cy="8.715" r="2.9" fill="var(--blue)" shapeRendering="geometricPrecision" />);
  return (
    <svg
      className={className}
      viewBox={`${minX} 0 ${width} 17.43`}
      width={width}
      height="17.43"
      fill="none"
      aria-hidden
    >
      {grain ? <LogoGrain>{mark}</LogoGrain> : <g fill="currentColor">{mark}</g>}
    </svg>
  );
}
