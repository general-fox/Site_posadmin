"use client";

import Link from "next/link";
import type { RefObject } from "react";
import { SITE_PRODUCTS } from "@/lib/site-navigation";
import { HeroActions } from "./hero-actions";
import { HeroProductPreview } from "./hero-product-previews";
import { RevealWords, useScrollReveal } from "./marketing-ui";
import { UiIcon } from "./ui-icon";
import styles from "./hero-stage.module.css";
import entry from "./hero-entrance.module.css";

const products = [
  { id: "flexbonusb", preview: "flexbonus", ...SITE_PRODUCTS.flexbonus, description: "Бонусы, скидки и лояльность гостей" },
  { id: "rezebra", preview: "rezebra", ...SITE_PRODUCTS.rezebra, description: "Бронирования, столы и загрузка зала" },
  { id: "foxcontrol", preview: "foxcontrol", ...SITE_PRODUCTS.foxControl, description: "Контроль кассовых операций" },
] as const;
const systems = ["r_keeper", "1С", "ЕГАИС", "ККТ", "Честный знак", "Меркурий", "IT-инфраструктура", "Техподдержка 24/7"];
function HeroProduct({ product, after }: {
  product: (typeof products)[number];
  after: RefObject<HTMLElement | null>;
}) {
  const revealRef = useScrollReveal<HTMLAnchorElement>({
    motion: "lift", blur: false, after, animateOnMount: true,
  });
  const { id, preview, name, category, description } = product;

  return <Link href={`/#${id}`} className={styles.slot} ref={revealRef} data-product-motion-card data-scroll-reveal="" data-reveal-on-load="" draggable={false}>
    <div className={styles.area}>
      <div className={styles.areaCopy}>
        <span className={styles.areaCategory}>{category}</span>
        <h3>{name}</h3>
        <span className={styles.productArrow}><UiIcon name="arrow-up-right" size={16} /></span>
        <p className={styles.description}>{description}</p>
      </div>
      <div className={styles.cardArt}><HeroProductPreview product={preview} /></div>
    </div>
  </Link>;
}

function HeroProducts({ after }: { after: RefObject<HTMLElement | null> }) {
  return <div
    className={styles.visual}
    role="region"
    aria-label="Собственные продукты Posadmin"
  >
    <div className={styles.areas}>
      {products.map(product =>
        <HeroProduct key={product.id} product={product} after={after} />
      )}
    </div>
  </div>;
}

export function HeroStage() {
  const headingRef = useScrollReveal<HTMLHeadingElement>({ delay: 0.12, animateOnMount: true });
  const actionsRef = useScrollReveal<HTMLDivElement>({ motion: "lift", blur: false, after: headingRef, animateOnMount: true });
  const atmosphereRef = useScrollReveal<HTMLDivElement>({ motion: "lift", blur: false, animateOnMount: true });
  const systemsRef = useScrollReveal<HTMLUListElement>({ motion: "lift", sequence: true, blur: false, after: actionsRef, animateOnMount: true });
  const dealerRef = useScrollReveal<HTMLAnchorElement>({ motion: "lift", blur: false, after: systemsRef, animateOnMount: true });

  return <div className={`${styles.hero} ${entry.sequence}`}>
    <div className={styles.copy}>
      <h1 className={styles.title} ref={headingRef} data-scroll-reveal="" data-reveal-on-load=""><RevealWords>Автоматизация и <span className={styles.unbroken}>IT-сопровождение</span> HoReCa</RevealWords></h1>
      <div ref={actionsRef} data-scroll-reveal="" data-reveal-on-load="" data-button-group=""><HeroActions /></div>
    </div>
    <div className={styles.presentation}>
      <div ref={atmosphereRef} className={styles.atmosphere} aria-hidden="true" data-scroll-reveal="" data-reveal-on-load="" />
      <div className={styles.copy}>
        <ul className={styles.systems} ref={systemsRef} role="list" aria-label="Направления работы" data-scroll-reveal="" data-reveal-on-load="">
          {systems.map((name) => <li key={name} data-reveal-item="">{name}</li>)}
        </ul>
        <a className={styles.dealer} ref={dealerRef} href="https://rkeeper.ru/dealers/" target="_blank" rel="noopener noreferrer" data-scroll-reveal="" data-reveal-on-load="">
          Официальный дилер r_keeper <UiIcon name="arrow-up-right" size={14} className={styles.dealerArrow} />
          <span className="sr-only">, откроется в новой вкладке</span>
        </a>
      </div>
      <HeroProducts after={dealerRef} />
    </div>
  </div>;
}
