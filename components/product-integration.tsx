import { UiIcon } from "./ui-icon";
import styles from "./marketing.module.css";

export function ProductIntegration({ reveal = false }: { reveal?: boolean }) {
  return <span className={styles.productIntegration} data-reveal-item={reveal ? "" : undefined}>
    <UiIcon name="check" size={15} />
    <span>Работает напрямую с r_keeper</span>
  </span>;
}
