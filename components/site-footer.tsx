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
      <SectionReveal className={styles.reveal} sequence rows>
        <div className={styles.inner}>
          <div className={styles.brand}>
            <p className={styles.tagline} data-reveal-item="">Технологии работают.<br />Вы занимаетесь своим делом.</p>
            <p className={styles.caption} data-reveal-item="">Автоматизация, сопровождение<br />{" "}и развитие ресторанного бизнеса.</p>
          </div>
          <nav className={styles.column} aria-label="Разделы внизу страницы">
            <h2 data-reveal-item=""><span>Разделы сайта</span></h2>
            <ul>
              {HOME_NAVIGATION.map((item) => <li key={item.id}><Link href={item.href} data-reveal-item="">{item.label}</Link></li>)}
            </ul>
          </nav>
          <nav className={styles.column} aria-label="Продукты Posadmin">
            <h2 data-reveal-item=""><span>Наши продукты</span></h2>
            <ul>
              {PRODUCT_NAVIGATION.map((product) => (
                <li key={product.href}>
                  <Link href={product.href} data-reveal-item="">{product.label}</Link>
                  <p className={styles.productNote} data-reveal-item="">{product.description}</p>
                </li>
              ))}
            </ul>
          </nav>
          <div className={`${styles.column} ${styles.contact}`}>
            <h2 data-reveal-item=""><span>На связи</span></h2>
            <a className={styles.phone} href={SITE_CONTACTS.phoneHref} data-reveal-item="">{SITE_CONTACTS.phone}</a>
            <p className={styles.hours} data-reveal-item="">Менеджер: {SITE_CONTACTS.managerHours.toLowerCase()}</p>
            <a className={styles.telegram} href={SITE_CONTACTS.telegramUrl} target="_blank" rel="noopener noreferrer" aria-label="Написать менеджеру в Telegram, откроется в новой вкладке" data-button-reveal="">Написать в Telegram<ArrowRight diagonal /></a>
            <p className={styles.support} data-reveal-item="">Техническая поддержка — 24/7</p>
          </div>
        </div>
        <div className={styles.bottom}>
          <p data-reveal-item="">© 2026 Posadmin</p>
          <Link className={styles.locations} href="/contacts" data-reveal-item="">Люберцы <span aria-hidden="true">·</span> Новороссийск</Link>
        </div>
        <nav className={styles.legal} aria-label="Правовые документы и cookies">
          {LEGAL_LINKS.map((link) => <Link key={link.href} href={link.href} data-reveal-item="">{link.label}</Link>)}
          <CookieSettingsButton className={styles.cookieSettings} />
        </nav>
      </SectionReveal>
      <Link ref={wordmark} className={styles.wordmark} href="/" aria-label="Posadmin — на главную">
        <span className={styles.wordmarkMask}>
          <SiteLogoMark className={styles.wordmarkSvg} grain />
        </span>
      </Link>
    </footer>
  );
}
