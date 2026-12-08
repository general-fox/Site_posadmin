"use client";

import { lazy, Suspense, useRef, useState } from "react";
import { SITE_PRODUCTS } from "@/lib/site-navigation";
import { FlexBonusPreview } from "./flexbonus-preview";
import { FoxControlTelegram } from "./fox-control-telegram";
import { ReZebraPreview } from "./rezebra-preview";
import { RevealLines, RevealWords, SectionReveal, useScrollReveal } from "./marketing-ui";
import { ProductIntegration } from "./product-integration";
import { SiteLogoMark } from "./site-logo-mark";
import { UiIcon } from "./ui-icon";
import { useProductShowcase } from "./use-product-showcase";
import ui from "./marketing.module.css";
import styles from "./products-section.module.css";

const CallbackDialog = lazy(() => import("./callback-dialog").then((module) => ({ default: module.CallbackDialog })));

const rezebraDemo = {
  href: "https://rezebra.rk7.online/",
  credential: "Demo",
};

const products = [
  {
    id: "flexbonusb",
    ...SITE_PRODUCTS.flexbonus,
    description: "Предлагайте гостям бонусы, скидки и сертификаты. В дашборде видно, как часто гости возвращаются и сколько тратят.",
    Preview: FlexBonusPreview,
  },
  {
    id: "rezebra",
    ...SITE_PRODUCTS.rezebra,
    website: "https://rezebra.ru/",
    description: "Ведите бронирования и рассаживайте гостей на плане зала. Хостес сразу видит свободные столы и время следующей брони.",
    Preview: ReZebraPreview,
  },
  {
    id: "foxcontrol",
    ...SITE_PRODUCTS.foxControl,
    website: "https://foxcontrol.ru/",
    description: "Получайте в Telegram уведомления об удалениях, скидках и переносах в r_keeper, а также отчёты по сменам для ресторана или всей сети.",
    Preview: FoxControlTelegram,
  },
] as const;

function productRevealOrder(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-reveal-item]"));
}

function RezebraDemoCredentials() {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "unavailable">("idle");
  const { credential } = rezebraDemo;

  async function copyCredential() {
    try {
      await navigator.clipboard.writeText(credential);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("unavailable");
    }
  }

  return (
    <div className={styles.demoCredentials} data-reveal-item="">
      <span>Логин и пароль</span>
      <button
        type="button"
        className={styles.copyDemoCredential}
        onClick={copyCredential}
        aria-label={`Скопировать ${credential} для логина и пароля`}
        title={`Скопировать ${credential}`}
        data-button-reveal="off"
      >
        {credential} <UiIcon name={copyStatus === "copied" ? "check" : "copy"} size={15} />
      </button>
      <span role="status" className={copyStatus === "unavailable" ? styles.demoCopyHint : "sr-only"}>
        {copyStatus === "copied" && `${credential} скопировано.`}
        {copyStatus === "unavailable" && `Введите ${credential} в оба поля.`}
      </span>
    </div>
  );
}

function ProductCard({ product, onConnect }: {
  product: (typeof products)[number];
  onConnect: () => void;
}) {
  const { id, name, category, description, Preview } = product;
  const step = useRef<HTMLDivElement>(null);
  const content = useScrollReveal<HTMLDivElement>({
    sequence: productRevealOrder, after: step, animateOnMount: true,
  });

  return (
    <div ref={step} id={id} className={styles.step} data-product-step="" data-reveal-state="waiting">
      <article className={styles.productRow} data-product-card={id} aria-labelledby={`${id}-title`}>
        <div ref={content} className={styles.body} data-repeat-reveal-row="" data-reveal-on-load="">
          <div className={styles.copy} data-product-copy="">
            <header>
              <p className={styles.category} data-reveal-item=""><RevealLines>{category}</RevealLines></p>
              <h3 id={`${id}-title`} tabIndex={-1} data-reveal-item=""><RevealWords>{name}</RevealWords></h3>
            </header>
            <ProductIntegration reveal />
            <p className={styles.description} data-reveal-item=""><RevealLines>{description}</RevealLines></p>
            <div className={styles.actions} data-product-actions="">
              {"website" in product ? (
                <a href={product.website} target="_blank" rel="noopener noreferrer" className={ui.primary} aria-label={`На сайт ${name}, откроется в новой вкладке`} data-reveal-item="" data-button-reveal="off">
                  На сайт {name} <UiIcon name="arrow-up-right" />
                </a>
              ) : (
                <button className={ui.primary} type="button" data-reveal-item="" data-button-reveal="off" onClick={onConnect}>
                  Узнать о подключении <UiIcon name="arrow-right" />
                </button>
              )}
              {id === "rezebra" && (
                <a href={rezebraDemo.href} target="_blank" rel="noopener noreferrer" className={`${ui.secondary} ${styles.lightAction}`} aria-label="Открыть демо Rezebra в новой вкладке" data-reveal-item="" data-button-reveal="off">
                  Открыть демо <UiIcon name="arrow-up-right" />
                </a>
              )}
              {id === "foxcontrol" && (
                <a href="/products/fox-control-daily-report-example.pdf" download="Fox-Control-ежедневный-отчёт.pdf" type="application/pdf" className={`${ui.secondary} ${styles.lightAction}`} data-reveal-item="" data-button-reveal="off">
                  Скачать пример отчёта <UiIcon name="download" />
                </a>
              )}
            </div>
            {id === "rezebra" && <RezebraDemoCredentials />}
          </div>
          <div className={styles.visual} data-product-visual={id} data-reveal-item="">
            <Preview />
          </div>
        </div>
      </article>
    </div>
  );
}

export function ProductsSection() {
  // Load on first use, then keep the dialog mounted for its close animation.
  const [callbackOpen, setCallbackOpen] = useState<boolean | null>(null);
  const gallery = useProductShowcase();

  return (
    <section className={ui.section} aria-labelledby="products-title">
      <div id="products" className={styles.showcase} data-scroll-replay="off">
        <header className={styles.header}>
          <SectionReveal animateOnMount replay>
            <p className={ui.eyebrow}>Продукты для вашего заведения</p>
            <h2 id="products-title" className={`${ui.heading} ${styles.brandTitle}`}>
              Сделано в <span data-reveal-word=""><SiteLogoMark className={styles.headingLogo} withDot /><span className="sr-only">Posadmin</span></span>
            </h2>
          </SectionReveal>
        </header>
        <div className={styles.gallery} ref={gallery}>
          {products.map(product => <ProductCard key={product.id} product={product} onConnect={() => setCallbackOpen(true)} />)}
        </div>
      </div>
      {callbackOpen !== null && <Suspense fallback={null}><CallbackDialog open={callbackOpen} onClose={() => setCallbackOpen(false)} /></Suspense>}
    </section>
  );
}
