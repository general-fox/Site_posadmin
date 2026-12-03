import { useId } from "react";
import { FoxBotAvatar } from "./fox-bot-avatar";
import { foxControlAlertSamples } from "./fox-control-alert-card";
import { FoxTypingBubble } from "./fox-typing-bubble";
import delivery from "./fox-chat-delivery.module.css";
import styles from "./fox-phone-preview.module.css";

function ChatHeader() {
  return <>
    <rect width="240" height="92" fill="#F7FAFC" />
    <text x="29" y="21" fontSize="12" fontWeight="650">20:24</text>
    <rect x="91" y="7" width="58" height="16" rx="8" fill="#14191E" />
    <circle cx="139.5" cy="15" r="2.4" fill="#253446" />
    <g fill="#233241">
      <rect x="165" y="15" width="2.6" height="4" rx=".6" />
      <rect x="168.6" y="13" width="2.6" height="6" rx=".6" />
      <rect x="172.2" y="11" width="2.6" height="8" rx=".6" />
      <rect x="175.8" y="9" width="2.6" height="10" rx=".6" />
      <rect x="198" y="10" width="17" height="9" rx="2.3" fill="none" stroke="#566473" strokeWidth=".9" />
      <rect x="200" y="12" width="13" height="5" rx="1" />
      <rect x="216" y="13" width="1.4" height="3" rx=".7" />
    </g>
    <path d="M182 12.5q5.5-4.5 11 0m-9 3q3.5-3 7 0m-5 2.5 1.4 1.2 1.4-1.2" fill="none" stroke="#233241" strokeWidth="1.7" strokeLinecap="round" />
    <path d="m16 52-8 8 8 8" fill="none" stroke="#147CBD" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <text x="21" y="65" fontSize="14" fill="#147CBD">Чаты</text>
    <text x="120" y="58" textAnchor="middle" fontWeight="650" fontSize="17">Fox Control</text>
    <text x="120" y="76" textAnchor="middle" fontSize="12" fill="#68798A">бот</text>
    <svg x="199" y="44" width="33" height="33"><FoxBotAvatar /></svg>
  </>;
}

function PdfBubble() {
  return <g className={delivery.pdf}>
    <path d="M25 134h165a15 15 0 0 1 15 15v58a15 15 0 0 1-15 15H22q-9 1-16 2 5-5 5-13v-62a15 15 0 0 1 14-15Z" fill="white" />
    <circle cx="42" cy="162" r="17" fill="#459CCE" />
    <path d="M36 152h8l5 5v14H36z" fill="none" stroke="#fff" strokeWidth="1.65" strokeLinejoin="round" />
    <path d="M44 152v6h5m-10 5h7m-7 3h5" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
    <text x="67" y="159" fontSize="13.5" fontWeight="650" fill="#176B9E">Отчёт за смену.pdf</text>
    <text x="67" y="176" fontSize="11" fill="#697B88">1,8 МБ · PDF</text>
    <text x="24" y="202" fontSize="14">Ресторан 01</text>
    <text x="195" y="214" className={styles.time}>08:55</text>
  </g>;
}

function AlertBubble() {
  const alert = foxControlAlertSamples.reduction;
  const [before, after, difference, operation] = alert.rows;
  return <g className={delivery.notification}>
    <path d="M25 230h175a15 15 0 0 1 15 15v191a15 15 0 0 1-15 15H22q-9 1-16 2 5-5 5-13V245a15 15 0 0 1 14-15Z" fill="white" />
    <text x="25" y="253" fontSize="13.5" fontWeight="650" fill="#176B9E">Fox Control</text>
    <text x="201" y="253" textAnchor="end" fontSize="11" fill="#677887">{alert.station}</text>
    <text x="25" y="279" fontSize="15.5" fontWeight="600">Уменьшение суммы</text>
    <text x="25" y="298" fontSize="15.5" fontWeight="600">заказа</text>
    <text x="24" y="336" fontSize="31" fontWeight="650" letterSpacing="-1.2" fill="#674453">{difference.value}</text>
    <rect x="22" y="349" width="181" height="60" rx="8" fill="#EFF3F6" />
    {[before, after].map((row, index) => (
      <g key={row.label} transform={`translate(0 ${index * 24})`}>
        <text x="33" y="372" fill="#566875" fontSize="13">{row.label}</text>
        <text x="192" y="372" textAnchor="end" fontWeight="600" fontSize="14">{row.value}</text>
      </g>
    ))}
    <text x="25" y="431" fontSize="12.5">{operation.label}</text>
    <text x="204" y="441" className={styles.time}>{alert.time}</text>
  </g>;
}

function Composer() {
  return <>
    <rect y="462" width="240" height="57" fill="#F2F6F9" />
    <path d="m9 480 8-8q3.5-3.5 6.4-.6 2.5 2.5-.7 5.8l-8.6 8.6q-2.5 2.5-4.5.6-1.8-1.8.8-4.4l7.2-7.1" fill="none" stroke="#5F7587" strokeWidth="1.7" strokeLinecap="round" />
    <rect x="32" y="467" width="171" height="29" rx="14.5" fill="white" />
    <text x="44" y="487" fontSize="13" fill="#7D8C99">Сообщение</text>
    <g fill="none" stroke="#37799D" strokeWidth="1.7" strokeLinecap="round">
      <rect x="215" y="471" width="8" height="14" rx="4" /><path d="M212 480a7 7 0 0 0 14 0m-7 8v4m-4 0h8" />
    </g>
    <rect x="86" y="508" width="68" height="3" rx="1.5" fill="#27313B" />
  </>;
}

export function FoxPhonePreview() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const historyId = `fox-history-${id}`;
  const paperId = `fox-paper-${id}`;
  return <svg className={styles.phone} viewBox="0 0 240 519" preserveAspectRatio="none" role="img" aria-labelledby={`fox-phone-title-${id}`}>
    <title id={`fox-phone-title-${id}`}>Чат с ботом Fox Control. Отчёт за смену и уведомление об уменьшении заказа на 620 рублей.</title>
    <defs>
      <clipPath id={historyId}><rect x="0" y="126" width="240" height="333" /></clipPath>
      <pattern id={paperId} width="78" height="76" patternUnits="userSpaceOnUse">
        <g stroke="#CAD8E0" strokeWidth="1.2" strokeLinejoin="round" fill="none">
          <path d="m10 18 16-6-4 13-5-4-3 3 1-5 7-4-6 5Z" />
          <path d="m52 50 1.5-4.5L55 50l4.5 1.5L55 53l-1.5 4.5L52 53l-4.5-1.5Z" />
        </g>
      </pattern>
    </defs>
    <rect width="240" height="519" fill="#E0EAF0" />
    <rect y="92" width="240" height="370" fill={`url(#${paperId})`} />
    <ChatHeader />
    <rect x="88" y="102" width="64" height="19" rx="9.5" fill="#91A6B3" />
    <text x="120" y="115.5" textAnchor="middle" fill="white" fontSize="11" fontWeight="600">Сегодня</text>
    <g clipPath={`url(#${historyId})`}>
      <FoxTypingBubble x={11} y={425} width={54} height={26} />
      <g className={delivery.stream}>
        <PdfBubble />
        <AlertBubble />
      </g>
    </g>
    <Composer />
  </svg>;
}
