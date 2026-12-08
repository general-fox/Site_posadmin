import { useEffect, useId, useState } from "react";
import type { PreviewPhase } from "./product-preview-frame";
import { ProductDemoCursor } from "./product-demo";
import { UiIcon } from "./ui-icon";
import styles from "./rezebra-preview.module.css";

type PlanTable = {
  number: number;
  x: number;
  y: number;
  round?: boolean;
  booking?: { guest: string; time: string; guests: string };
};

const planWidth = 600;
const planHeight = 250;
// Half the height of a lining digit above its alphabetic baseline.
const digitBaselineOffset = ".36em";
const demoTarget = { number: 17, x: 490, y: 54, booking: { guest: "Илья Миронов", time: "20:20", guests: "4 гостя" } };
const tables: readonly PlanTable[] = [
  { number: 15, x: 110, y: 54 },
  { number: 16, x: 300, y: 54, round: true, booking: { guest: "Анна Орлова", time: "17:52", guests: "2 гостя" } },
  demoTarget,
  { number: 20, x: 110, y: 190, round: true },
  { number: 21, x: 300, y: 190 },
  { number: 22, x: 490, y: 190, round: true },
];

const demoCycle = [
  { stage: "aiming", delay: 500 },
  { stage: "pressing", delay: 510 },
  { stage: "open", delay: 340 },
  { stage: "resting", delay: 3100 },
] as const;
type DemoStage = (typeof demoCycle)[number]["stage"];

function Table({ table, selected, pressSequence, manualPress, panelId, onSelect }: {
  table: PlanTable;
  selected: boolean;
  pressSequence?: number;
  panelId: string;
  manualPress: boolean;
  onSelect: (number: number) => void;
}) {
  const { number, x, y, round, booking } = table;
  const halfWidth = round ? 38 : 57;
  const halfHeight = round ? 38 : 29;
  const radius = round ? 38 : 13;
  const shape = { x: -halfWidth, y: -halfHeight, width: halfWidth * 2, height: halfHeight * 2, rx: radius };

  return <g transform={`translate(${x} ${y})`} data-booked={Boolean(booking)} data-selected={selected}>
    <g key={pressSequence ?? "idle"} className={styles.tableArt} data-pressed={pressSequence !== undefined}>
      <g className={styles.tableFace}>
        <g className={styles.chairs}>
          <rect x="-12" y={-halfHeight - 13} width="24" height="24" rx="9" />
          <rect x="-12" y={halfHeight - 9} width="24" height="24" rx="9" />
          <rect x={-halfWidth - 14} y="-12" width="25" height="24" rx="9" />
          <rect x={halfWidth - 11} y="-12" width="25" height="24" rx="9" />
        </g>
        <rect {...shape} y={shape.y + 4} className={styles.tableDepth} />
        <rect {...shape} className={styles.tableSurface} />
        <text className={styles.tableNumber} y={booking ? -11 : 0} dy={digitBaselineOffset}>{number}</text>
        {booking && <text className={styles.tableTime} y="12" dy={digitBaselineOffset}>{booking.time}</text>}
      </g>
      {manualPress && <g transform="translate(8 5)" pointerEvents="none" aria-hidden="true">
        <circle className={styles.tapWave} r="12" />
        <circle className={styles.tapPoint} r="6" />
      </g>}
    </g>
    {booking && <g
      className={styles.tableButton}
      id={`${panelId}-table-${number}`}
      role="button"
      tabIndex={0}
      aria-label={`Бронь стола ${number} на ${booking.time}`}
      aria-expanded={selected}
      aria-controls={panelId}
      onClick={() => onSelect(number)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) onSelect(number);
      }}
    >
      <rect x={-halfWidth - 18} y={-halfHeight - 13} width={shape.width + 36} height={shape.height + 28} fill="transparent" />
      <rect className={styles.selectionRing} x={-halfWidth - 6} y={-halfHeight - 6}
        width={shape.width + 12} height={shape.height + 12} rx={radius + 6} />
    </g>}
  </g>;
}

export function ReZebraPlannerScreen({ phase }: { phase: PreviewPhase }) {
  const titleId = useId();
  const descriptionId = useId();
  const panelId = useId();
  const [detail, setDetail] = useState<{ number: number; open: boolean } | null>(null);
  const [tap, setTap] = useState<{ number: number; sequence: number } | null>(null);
  const [demoStage, setDemoStage] = useState<DemoStage>("resting");
  const demoPlaying = phase === "playing" && detail === null;
  const playbackStage = demoPlaying ? demoStage : "resting";
  const demoPressing = playbackStage === "pressing";
  const open = detail?.open ?? (playbackStage === "open" || phase === "settled");
  const number = detail?.number ?? demoTarget.number;
  const table = tables.find((item) => item.number === number);

  useEffect(() => {
    if (!demoPlaying) {
      setDemoStage("resting");
      return;
    }

    let timer: number;
    const advance = (index: number) => {
      const { stage, delay } = demoCycle[index];
      timer = window.setTimeout(() => {
        setDemoStage(stage);
        advance((index + 1) % demoCycle.length);
      }, delay);
    };
    advance(0);
    return () => window.clearTimeout(timer);
  }, [demoPlaying]);

  useEffect(() => {
    if (!tap || detail?.open) return;
    const showBooking = () => setDetail({ number: tap.number, open: true });
    if (phase !== "playing") {
      showBooking();
      return;
    }
    const timer = window.setTimeout(showBooking, 340);
    return () => window.clearTimeout(timer);
  }, [tap, detail?.open, phase]);

  const pressTable = (next: number) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTap(null);
      setDetail({ number: next, open: true });
      return;
    }
    setDetail({ number, open: false });
    setTap((previous) => ({ number: next, sequence: (previous?.sequence ?? 0) + 1 }));
  };

  const closePanel = () => {
    document.getElementById(`${panelId}-table-${tap?.number ?? number}`)?.focus({ preventScroll: true });
    setTap(null);
    setDetail({ number, open: false });
  };

  return <div className={styles.scene} data-demo-stage={playbackStage} onKeyDown={(event) => {
    if (event.key === "Escape" && (open || tap)) closePanel();
  }}>
    <div className={styles.planArea}>
      <div className={styles.planCanvas}>
        <svg className={styles.plan} viewBox={`0 0 ${planWidth} ${planHeight}`} role="group"
          aria-labelledby={titleId} aria-describedby={descriptionId} xmlns="http://www.w3.org/2000/svg">
          <title id={titleId}>План зала Rezebra</title>
          <desc id={descriptionId}>Выберите стол 16 или 17, чтобы посмотреть время брони и количество гостей.</desc>
          <g textAnchor="middle">
            {tables.map((item) => <Table key={item.number} table={item} selected={open && number === item.number}
              pressSequence={tap?.number === item.number ? tap.sequence : demoPressing && item.number === demoTarget.number ? 0 : undefined}
              manualPress={tap?.number === item.number} panelId={panelId} onSelect={pressTable} />)}
          </g>
        </svg>
        <div className={styles.cursor} data-stage={playbackStage} aria-hidden="true" style={{
          left: `${100 * demoTarget.x / planWidth}%`,
          top: `${100 * demoTarget.y / planHeight}%`,
        }}>
          <ProductDemoCursor pressed={demoPressing} />
        </div>
      </div>
    </div>
    <div className={styles.panel} id={panelId} role="region" aria-label="Информация о брони"
      data-open={open} aria-hidden={!open} inert={!open}
      onFocus={() => {
        if (demoPlaying && open) setDetail({ number, open: true });
      }}>
      {table?.booking && <>
        <span className={styles.confirmationMark} aria-hidden="true"><UiIcon name="check" size={14} /></span>
        <div className={styles.bookingCopy}>
          <strong>Бронь подтверждена</strong>
          <p>Стол {table.number} · {table.booking.guests}</p>
          <span className="sr-only">{table.booking.guest}</span>
        </div>
        <time className={styles.bookingTime} dateTime={table.booking.time}>{table.booking.time}</time>
        <button type="button" aria-label="Закрыть бронь" className={styles.close} data-button-reveal="off" onClick={closePanel}><UiIcon name="close" size={14} /></button>
      </>}
    </div>
  </div>;
}
