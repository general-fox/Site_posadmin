import { useId } from "react";
import { foxControlAlertSamples } from "./fox-control-alert-card";
import { FlexBonusLogo } from "./flexbonus-logo";
import styles from "./hero-product-preview-content.module.css";

type PreviewProduct = "rezebra" | "flexbonus" | "foxcontrol";
type PreviewEffects = { shadow: string; fade: string; blur: string };

function LoyaltyPreview({ shadow, fade, blur }: PreviewEffects) {
  return <>
    <g mask={fade} className={styles.loyaltyBackground}>
      <g filter={blur}>
        <rect x="57" y="24" width="228" height="152" rx="16" className={styles.ghostPanel} />
        <text x="74" y="46" className={styles.ghostTitle}>Лояльность</text>
        <rect x="73" y="55" width="196" height="37" rx="8" className={styles.sheet} />
        <rect x="73" y="99" width="196" height="37" rx="8" className={styles.sheet} />
        <rect x="94" y="155" width="164" height="27" rx="8" className={styles.ghostPanel} />
      </g>
    </g>
    <g transform="rotate(-7 147 106)" filter={shadow}>
      <rect x="44" y="49" width="206" height="114" rx="14" className={styles.sheet} />
      <g transform="translate(59 62) scale(.5)"><FlexBonusLogo symbolOnly /></g>
      <text x="85" y="76" className={styles.label}>Карта гостя</text>
      <text x="59" y="120" className={styles.balance}>850<tspan className={styles.detail} dx="6">баллов</tspan></text>
      <path transform="translate(62 133)" fill="currentColor"
        d="M0 0h2v12H0zM4 0h1v12H4zM7 0h3v12H7zM12 0h2v12h-2zM17 0h1v12h-1zM20 0h3v12h-3zM26 0h2v12h-2zM31 0h1v12h-1zM35 0h3v12h-3zM41 0h2v12h-2zM46 0h1v12h-1zM50 0h3v12h-3zM56 0h2v12h-2zM61 0h1v12h-1z" />
    </g>
    <g transform="translate(202 101) rotate(5 65 34)" filter={shadow}>
      <path className={styles.ticket} d="M12 0h81a5 5 0 0 0 10 0h15a12 12 0 0 1 12 12v44a12 12 0 0 1-12 12h-15a5 5 0 0 0-10 0H12A12 12 0 0 1 0 56V12A12 12 0 0 1 12 0Z" />
      <path className={styles.ticketStub} d="M103 0h15a12 12 0 0 1 12 12v44a12 12 0 0 1-12 12h-15a5 5 0 0 0-5-5V5a5 5 0 0 0 5-5Z" />
      <text x="14" y="22" className={styles.detail}>Купон</text>
      <text x="13" y="52" className={styles.discount}>−10%</text>
    </g>
  </>;
}

const otherBookings = [
  { time: "18:30", details: "Стол 3 · 2 гостя", y: 29 },
  { time: "19:00", details: "Стол 5 · 2 гостя", y: 63 },
  { time: "20:00", details: "Стол 4 · 3 гостя", y: 145 },
  { time: "20:30", details: "Стол 6 · 4 гостя", y: 179 },
];

function ReservationPreview({ shadow, fade, blur }: PreviewEffects) {
  return <>
    <g mask={fade} className={styles.bookingBackground}>
      <g filter={blur}>
        {otherBookings.map(({ time, details, y }) => (
          <g key={time} transform={`translate(57 ${y})`}>
            <rect width="246" height="28" rx="8" className={styles.ghostPanel} />
            <circle cx="15" cy="14" r="4" className={styles.ghostDot} />
            <text x="27" y="18" className={styles.ghostTitle}>{details}</text>
            <text x="232" y="18" className={styles.ghostTitle} textAnchor="end">{time}</text>
          </g>
        ))}
      </g>
    </g>
    <g filter={shadow}>
      <rect x="28" y="87" width="304" height="52" rx="12" className={styles.selected} />
      <circle cx="52" cy="113" r="11" className={styles.indicator} />
      <path d="m48 113 2.8 2.8 5-5.3" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <text x="71" y="110" className={styles.selectedTitle}>Бронь подтверждена</text>
      <text x="71" y="126" className={styles.selectedDetail}>Стол 8 · 4 гостя</text>
      <text x="315" y="121" className={styles.bookingTime} textAnchor="end">19:30</text>
    </g>
  </>;
}

function OperationsPreview({ shadow, fade, blur }: PreviewEffects) {
  const { station, time, rows: [before, after, delta] } = foxControlAlertSamples.reduction;

  return <g transform="matrix(.96 -.24 .4 .85 -25 70)">
    <g mask={fade}>
      <rect x="30" y="31" width="294" height="153" rx="13" className={styles.window} filter={shadow} />
      <g className={styles.windowChrome}>
        <circle cx="44" cy="44" r="2" /><circle cx="51" cy="44" r="2" /><circle cx="58" cy="44" r="2" />
        <text x="68" y="48" className={styles.detail}>Журнал операций</text>
      </g>
      <g filter={blur} className={styles.operationsBackground}>
        {[before, after].map(({ label, value }, i) => <g key={label} transform={`translate(0 ${118 + i * 27})`}>
          <rect x="43" width="268" height="21" rx="6" className={styles.ghostPanel} />
          <text x="54" y="15" className={styles.ghostTitle}>{label}</text>
          <text x="296" y="15" className={styles.ghostTitle} textAnchor="end">{value}</text>
        </g>)}
      </g>
    </g>
    <g filter={shadow}>
      <rect x="41" y="61" width="272" height="48" rx="9" className={styles.operationsRow} />
      <circle cx="58" cy="85" r="9" className={styles.indicator} />
      <path d="M58 81v7m-3-3 3 3 3-3" fill="none" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <text x="74" y="82" className={styles.label}>Сумма уменьшена</text>
      <text x="74" y="98" className={styles.detail}>{station} · {time}</text>
      <text x="299" y="92" className={styles.change} textAnchor="end">{delta.value}</text>
    </g>
  </g>;
}

export function HeroProductPreview({ product }: { product: PreviewProduct }) {
  const id = useId();
  const effects = {
    shadow: `url(#${id}-shadow)`,
    fade: `url(#${id}-fade)`,
    blur: `url(#${id}-blur)`,
  };

  return <svg viewBox="0 0 360 204" className={styles.scene} aria-hidden="true" focusable="false">
    <defs>
      <filter id={`${id}-shadow`} x="-24%" y="-30%" width="150%" height="180%">
        <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#253147" floodOpacity=".13" />
      </filter>
      <filter id={`${id}-blur`} x="-12%" y="-20%" width="124%" height="140%">
        <feGaussianBlur stdDeviation="1.45" />
      </filter>
      <linearGradient id={`${id}-depth`} x2="0" y2="1">
        <stop offset="0" stopColor="white" stopOpacity=".25" />
        <stop offset=".35" stopColor="white" />
        <stop offset=".64" stopColor="white" stopOpacity=".9" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </linearGradient>
      <mask id={`${id}-fade`} maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="205">
        <rect width="360" height="205" fill={`url(#${id}-depth)`} />
      </mask>
    </defs>
    {product === "flexbonus" && <LoyaltyPreview {...effects} />}
    {product === "rezebra" && <ReservationPreview {...effects} />}
    {product === "foxcontrol" && <OperationsPreview {...effects} />}
  </svg>;
}
