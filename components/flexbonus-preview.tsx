import type { CSSProperties } from "react";
import { formatFlexNumber, purchaseDays } from "./flexbonus-demo-data";
import { FlexBonusLogo } from "./flexbonus-logo";
import { ProductDemo, ProductDemoCursor } from "./product-demo";
import styles from "./flexbonus-demo.module.css";

const sales = purchaseDays.reduce((sum, day) => sum + day.amount, 0);
const salesTotal = formatFlexNumber(sales);
const highestSale = Math.max(...purchaseDays.map(day => day.amount));
const chartMaximum = Math.ceil(highestSale / 50_000) * 50_000;
const chartTicks = [chartMaximum, chartMaximum / 2, 0];

export function FlexBonusPreview() {
  return (
    <ProductDemo label={`Flexbonus — динамика покупок за сентябрь. Сумма покупок ${salesTotal} ₽.`}>
      <div className={styles.frame} aria-hidden="true">
        <div className={styles.scene}>
          <div className={styles.toolbar}>
            <FlexBonusLogo className={styles.logo} />
            <div className={styles.active}>
              Дашборд
              <span className={styles.cursorAnchor}>
                <span className={styles.pressRing} />
                <ProductDemoCursor className={styles.cursor} />
              </span>
            </div>
            <div className={styles.navigationItem}>Клиенты</div>
            <div className={styles.navigationItem}>Бонусы</div>
          </div>

          <div className={styles.chart}>
            <div className={styles.chartHead}>
              <div className={styles.heading}>
                <strong>Динамика покупок</strong>
                <span>Сентябрь 2026</span>
              </div>
              <dl className={styles.metrics}>
                <dt>Сумма покупок</dt>
                <dd>{salesTotal} <span>₽</span></dd>
              </dl>
            </div>
            <div className={styles.chartBody}>
              <div className={styles.chartTicks}>
                {chartTicks.map(value => <span key={value}>{formatFlexNumber(value / 1_000)}{value > 0 && " тыс."}</span>)}
              </div>
              <div className={styles.plot}>
                <div className={styles.grid}><span /><span /></div>
                <div className={styles.bars}>
                  {purchaseDays.map((day, index) => <span key={day.date} style={{
                    height: `${day.amount / chartMaximum * 100}%`,
                    "--bar-index": index,
                  } as CSSProperties} />)}
                </div>
              </div>
              <div className={styles.chartDates}><span>1 сен</span><span>15 сен</span><span>30 сен</span></div>
            </div>
          </div>
        </div>
      </div>
    </ProductDemo>
  );
}
