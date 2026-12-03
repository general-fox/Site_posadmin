import { FoxBotAvatar } from "./fox-bot-avatar";
import { foxControlAlertSamples } from "./fox-control-alert-card";
import { ProductDemo, ProductDemoCursor } from "./product-demo";
import { UiIcon } from "./ui-icon";
import styles from "./fox-control-telegram.module.css";

const alert = foxControlAlertSamples.reduction;
const [before, after, difference] = alert.rows;

function DocumentIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 4h5" />
  </svg>;
}

export function FoxControlTelegram() {
  return (
    <ProductDemo label="Демонстрация Fox Control в Telegram. Бот присылает отчёт за смену, где видно уменьшение суммы заказа на 620 рублей.">
      <div className={styles.scene} aria-hidden="true">
        <div className={styles.conversation}>
          <div className={styles.sender}>
            <FoxBotAvatar className={styles.avatar} />
            <div><strong>Fox Control</strong><span>Бот в Telegram</span></div>
          </div>
          <div className={styles.message}>
            Отчёт за смену готов <time dateTime="08:55">08:55</time>
          </div>
          <div className={styles.fileSlot}>
            <div className={styles.file}>
              <span className={styles.fileIcon}><DocumentIcon /></span>
              <span className={styles.fileInfo}>
                <strong>Отчёт за смену.pdf</strong>
                <span>Ресторан 01 · PDF</span>
              </span>
              <UiIcon name="arrow-up-right" className={styles.openIcon} size={16} />
            </div>
            <span className={styles.tap} />
            <div className={styles.pointer}><ProductDemoCursor /></div>
          </div>
        </div>
        <div className={styles.report}>
          <div className={styles.sheet}>
            <div className={styles.reportHeading}>
              <strong>Отчёт за смену</strong>
              <span>Ресторан 01 · Кассовые операции</span>
            </div>
            <div className={styles.operation}>
              <div className={styles.operationInfo}>
                <strong>Сумма заказа уменьшена</strong>
                <span>{alert.station} · <time dateTime={alert.time}>{alert.time}</time></span>
              </div>
              <strong className={styles.loss}>{difference.value}</strong>
            </div>
            <div className={styles.totals}>
              <span>{before.label} <strong>{before.value}</strong></span>
              <UiIcon name="arrow-right" size={13} />
              <span>{after.label} <strong>{after.value}</strong></span>
            </div>
          </div>
        </div>
      </div>
    </ProductDemo>
  );
}
