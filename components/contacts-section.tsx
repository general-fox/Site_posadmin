"use client";

import { lazy, Suspense, useRef, useState } from "react";
import { SITE_CONTACTS } from "@/lib/site-contacts";
import { ArrowRight, SectionReveal } from "./marketing-ui";
import ui from "./marketing.module.css";
import styles from "./contacts-section.module.css";

const CallbackDialog = lazy(() => import("./callback-dialog").then((module) => ({ default: module.CallbackDialog })));

export function ContactsSection({ flushTop = false }: { flushTop?: boolean }) {
  // Load on first use, then keep the dialog mounted for its close animation.
  const [callbackOpen, setCallbackOpen] = useState<boolean | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const descriptionRef = useRef<HTMLParagraphElement>(null);

  return (
    <section
      id="contact"
      data-header-surface="dark"
      aria-labelledby="contacts-title"
      className={`${ui.section} ${styles.section}${flushTop ? ` ${styles.flushTop}` : ""}`}
    >
      <div className={styles.glow} aria-hidden="true" />
      <div className={`${ui.shell} ${styles.content}`}>
        <div className={ui.sectionHeader}>
          <SectionReveal>
            <p className={`${ui.eyebrow} ${styles.eyebrow}`}>Контакты</p>
            <h2 id="contacts-title" className={ui.heading} ref={headingRef}>
              Давайте найдём<br /><span className={styles.muted}>решение</span>
            </h2>
          </SectionReveal>
          <SectionReveal after={headingRef}>
            <p className={`${ui.lead} ${styles.lead}`} ref={descriptionRef}>
              Расскажите о своей задаче — поможем с запуском,
              сопровождением или развитием вашего бизнеса.
            </p>
          </SectionReveal>
        </div>

        <div className={styles.grid}>
          <SectionReveal className={styles.direct} motion="lift" blur={false} after={descriptionRef}>
            <div>
              <h3 className={styles.label}>Связаться с командой</h3>
              <a className={styles.phone} href={SITE_CONTACTS.phoneHref}>
                {SITE_CONTACTS.phone}
              </a>
              <p className={styles.hours}>
                Менеджер на связи<br />{SITE_CONTACTS.managerHours}
              </p>
            </div>
            <div className={styles.actions}>
              <a
                data-button-reveal=""
                className={`${ui.primary} ${styles.telegram}`}
                href={SITE_CONTACTS.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Написать менеджеру в Telegram"
              >
                Написать менеджеру <ArrowRight diagonal />
              </a>
              <span className={styles.channel}>В Telegram — через бота Posadmin</span>
              <button type="button" className={ui.textLink} onClick={() => setCallbackOpen(true)}>
                Заказать звонок <ArrowRight />
              </button>
            </div>
          </SectionReveal>

          <div className={styles.offices}>
            {SITE_CONTACTS.offices.map((office, index) => (
              <SectionReveal key={office.city} className={styles.office} motion="lift" blur={false} after={descriptionRef} delay={index * 0.09}>
                <div className={styles.officeTop}>
                  <span className={styles.label}>{office.region}</span>
                  <span className={styles.officeNumber} aria-hidden="true">0{index + 1}</span>
                </div>
                <h3 id={`office-${index + 1}`}>{office.city}</h3>
                <address>{office.street}</address>
                <a
                  data-button-reveal=""
                  className={ui.textLink}
                  href={`https://yandex.ru/maps/?text=${encodeURIComponent(office.mapQuery)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${office.city}: открыть адрес на Яндекс Картах`}
                >
                  Открыть на карте <ArrowRight diagonal />
                </a>
              </SectionReveal>
            ))}
          </div>
        </div>
      </div>
      {callbackOpen !== null && <Suspense fallback={null}><CallbackDialog open={callbackOpen} onClose={() => setCallbackOpen(false)} /></Suspense>}
    </section>
  );
}
