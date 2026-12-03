"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { SiteLogoMark } from "./site-logo-mark";
import styles from "./site-footer.module.css";
import { ArrowRight, SectionReveal } from "./marketing-ui";
import { SITE_CONTACTS } from "@/lib/site-contacts";
import { HOME_NAVIGATION, PRODUCT_NAVIGATION } from "@/lib/site-navigation";
import { LEGAL_LINKS } from "@/lib/privacy-config";
import { CookieSettingsButton } from "./cookie-settings-button";

export function SiteFooter() {
  const wordmark = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const link = wordmark.current;
    if (!link || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= .6) {
        link.dataset.wordmarkEntrance = "entering";
      } else if (entry.intersectionRatio < .15) {
        delete link.dataset.wordmarkEntrance;
      }
    }, { threshold: [.15, .6] });
    observer.observe(link);
    return () => {
      observer.disconnect();
      delete link.dataset.wordmarkEntrance;
    };
  }, []);

  return (
    <footer className={styles.footer} data-header-surface="dark">
      <div className={styles.reveal}>
      <SectionReveal className={styles.inner} rows>
        <div className={styles.brand}>
          <p className={styles.tagline}>Технологии работают.<br />Вы занимаетесь своим делом.</p>
          <p className={styles.caption}>Автоматизация, сопровождение<br />и развитие ресторанного бизнеса.</p>
        </div>
        <nav className={styles.column} aria-label="Разделы внизу страницы">
          <h2><span>Разделы сайта</span></h2>
          <ul>
            {HOME_NAVIGATION.map((item) => <li key={item.id}><Link href={item.href}>{item.label}</Link></li>)}
          </ul>
        </nav>
        <nav className={styles.column} aria-label="Продукты Posadmin">
          <h2><span>Наши продукты</span></h2>
          <ul>
            {PRODUCT_NAVIGATION.map((product) => <li key={product.href}><Link href={product.href}>{product.label}</Link><p className={styles.productNote}>{product.description}</p></li>)}
          </ul>
        </nav>
        <div className={`${styles.column} ${styles.contact}`}>
          <h2><span>На связи</span></h2>
          <a className={styles.phone} href={SITE_CONTACTS.phoneHref}>{SITE_CONTACTS.phone}</a>
          <p className={styles.hours}>Менеджер: {SITE_CONTACTS.managerHours.toLowerCase()}</p>
          <a className={styles.telegram} href={SITE_CONTACTS.telegramUrl} target="_blank" rel="noopener noreferrer" aria-label="Написать менеджеру в Telegram, откроется в новой вкладке" data-button-reveal="">Написать в Telegram<ArrowRight diagonal /></a>
          <p className={styles.support}>Техническая поддержка — 24/7</p>
        </div>
      </SectionReveal>
      <div className={styles.bottom}>
        <p>© 2026 Posadmin</p>
        <Link className={styles.locations} href="/contacts">Люберцы <span aria-hidden="true">·</span> Новороссийск</Link>
      </div>
      <nav className={styles.legal} aria-label="Правовые документы и cookies">
        {LEGAL_LINKS.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
        <CookieSettingsButton className={styles.cookieSettings} />
      </nav>
      </div>
      <Link ref={wordmark} className={styles.wordmark} href="/" aria-label="Posadmin — на главную">
        <span className={styles.wordmarkMask}>
          <SiteLogoMark className={styles.wordmarkSvg} grain />
        </span>
      </Link>
    </footer>
  );
}
