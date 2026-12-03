import type { CSSProperties } from "react";
import { formatFlexNumber, purchaseDays } from "./flexbonus-demo-data";
import { FlexBonusLogo } from "./flexbonus-logo";
import { ProductBrowserChrome } from "./product-preview-frame";
import styles from "./flexbonus-preview.module.css";

const totalSales = purchaseDays.reduce((sum, day) => sum + day.amount, 0);
const totalOrders = purchaseDays.reduce((sum, day) => sum + day.orders, 0);
const peakDay = purchaseDays.reduce((peak, day) => day.amount > peak.amount ? day : peak);
const chartCeiling = Math.ceil(peakDay.amount / 50_000) * 50_000;
const metrics = [
  ["Заказы", formatFlexNumber(totalOrders), ""],
  ["Средний чек", formatFlexNumber(totalSales / totalOrders), "₽"],
  ["Новые клиенты", "52", ""],
] as const;

const navigation = ["Дашборд", "Отчёты", "Клиенты", "Сегменты", "Счета", "Заказы", "Подписки", "Сертификаты", "Купоны"];
const administration = ["Программы", "Типы счетов", "Объекты"];

export function FlexDashboard() {
  return (
    <div className={styles.dashboard}>
      <div className={styles.chrome}><ProductBrowserChrome title="Flexbonus" /></div>
      <div className={styles.window}>
        <aside className={styles.sidebar} aria-hidden="true">
          <FlexBonusLogo className={styles.logo} />
          <div className={styles.menu}>
            <p>Управление</p>
            {navigation.map(item => <span className={item === "Дашборд" ? styles.current : undefined} key={item}>{item}</span>)}
            <p>Администрирование</p>
            {administration.map(item => <span key={item}>{item}</span>)}
          </div>
          <div className={styles.profile}><span>А</span>Администратор</div>
        </aside>
        <div className={styles.main}>
          <FlexBonusLogo className={styles.mobileLogo} />
          <DashboardOverview />
        </div>
      </div>
    </div>
  );
}

function DashboardOverview() {
  return (
    <>
      <header className={styles.header}>
        <h4>Обзор лояльности</h4>
        <p><time dateTime="2026-09">Сентябрь 2026</time> · 30 дней</p>
      </header>

      <dl className={styles.metrics}>
        {metrics.map(([label, value, unit]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}{unit && <span> {unit}</span>}</dd>
          </div>
        ))}
        <div className={styles.sales}>
          <dt className="sr-only">Сумма покупок</dt>
          <dd className={styles.salesArt}><span className="sr-only">{formatFlexNumber(totalSales)} ₽</span></dd>
        </div>
      </dl>

      <div className={styles.analytics}>
        <div className={styles.panelSlot}>
          <div className={styles.chartPanel} role="img" aria-label={`Динамика покупок за сентябрь. Максимум — ${formatFlexNumber(peakDay.amount)} ₽, ${Number(peakDay.date.slice(-2))} сентября. 314 счетов с покупками, 46% с повторной покупкой.`}>
            <div className={styles.chartArt} aria-hidden="true">
              <div className={styles.bars}>
                {purchaseDays.map((day, index) => (
                  <span key={day.date} style={{
                    height: `${day.amount / chartCeiling * 100}%`,
                    "--bar-delay": `${index * 13}ms`,
                  } as CSSProperties} />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className={styles.panelSlot}>
          <div className={styles.bonuses} role="img" aria-label="Бонусы. Баланс счетов 32 150 баллов. Начислено 12 850, списано 6 180, сгорело 420.">
            <div className={styles.bonusArt} />
          </div>
        </div>
      </div>
    </>
  );
}
