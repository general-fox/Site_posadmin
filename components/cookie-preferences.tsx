"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import {
  COOKIE_CONSENT_KEY, COOKIE_SETTINGS_EVENT, analyticsPagePath, createCookieConsent,
  getMetrikaId, isAnalyticsEnvironment, parseCookieConsent, readCookieConsent,
  recordAnalyticsPage, startMetrika, stopMetrika, type CookieConsent,
} from "@/lib/cookie-consent";
import styles from "./cookie-preferences.module.css";

const counterId = getMetrikaId(process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID);

export function CookiePreferences() {
  const pathname = usePathname();
  const isAdmin = pathname === "/admin" || pathname?.startsWith("/admin/");
  const [ready, setReady] = useState(false);
  const [available, setAvailable] = useState(false);
  const [consent, setConsent] = useState<CookieConsent | null>(null);
  const [opened, setOpened] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const consentRef = useRef<CookieConsent | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const bannerId = useId();
  consentRef.current = consent;
  const mayRun = ready && available && consent?.analytics === true && !isAdmin && analyticsPagePath(pathname ?? "") !== null;

  useEffect(() => {
    setAvailable(counterId !== null && isAnalyticsEnvironment(
      window.location.origin,
      process.env.NODE_ENV === "production",
      process.env.NEXT_PUBLIC_REVIEW_DEMO === "true",
    ));
    setConsent(readCookieConsent());
    setReady(true);
    const show = () => {
      if (window.location.pathname === "/admin" || window.location.pathname.startsWith("/admin/")) return;
      setSavedNotice("");
      setOpened(true);
    };
    const sync = (event: StorageEvent) => {
      if (event.key !== COOKIE_CONSENT_KEY && event.key !== null) return;
      const next = readCookieConsent();
      // Stop synchronously, including when another tab removes or invalidates the preference.
      if (!next?.analytics) stopMetrika();
      consentRef.current = next;
      setConsent(next);
    };
    window.addEventListener(COOKIE_SETTINGS_EVENT, show);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(COOKIE_SETTINGS_EVENT, show);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!mayRun || counterId === null) { stopMetrika(); return; }
    return startMetrika(counterId, () => {
      const current = consentRef.current;
      return current !== null && parseCookieConsent(JSON.stringify(current))?.analytics === true
        && analyticsPagePath(window.location.pathname) !== null;
    });
  }, [ready, mayRun]);

  useEffect(() => {
    if (mayRun && pathname) recordAnalyticsPage(pathname);
  }, [mayRun, pathname]);

  useEffect(() => {
    if (!consent) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      const remaining = consent.expiresAt - Date.now();
      if (remaining <= 0) {
        consentRef.current = null;
        stopMetrika();
        setConsent(null);
        try { window.localStorage.removeItem(COOKIE_CONSENT_KEY); } catch { /* No storage access: stay opted out. */ }
      } else {
        // Browser timers cannot safely hold a full 180-day delay.
        timer = setTimeout(check, Math.min(remaining, 2_147_000_000));
      }
    };
    check();
    return () => clearTimeout(timer);
  }, [consent]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (opened && !isAdmin) {
      if (!dialog.open) dialog.showModal();
      titleRef.current?.focus();
    } else if (dialog.open) dialog.close();
  }, [opened, isAdmin]);

  const close = () => {
    dialogRef.current?.close();
    setOpened(false);
  };

  const save = (analytics: boolean) => {
    const next = createCookieConsent(analytics && available);
    if (!next.analytics) stopMetrika();
    consentRef.current = next;
    let persisted = true;
    try { window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(next)); }
    catch { persisted = false; }
    setConsent(next);
    setSavedNotice(persisted
      ? next.analytics ? "Аналитические cookie разрешены. Настройки можно изменить внизу страницы." : "Аналитические cookie отключены. Формы сайта остаются доступны."
      : "Браузер не разрешил сохранить выбор. Он действует в этой вкладке до перезагрузки.");
    if (persisted) close();
    else setOpened(true);
  };

  if (!ready || isAdmin) return null;
  return <>
    {available && !consent && !opened && <aside className={styles.banner} aria-labelledby={bannerId} data-lenis-prevent>
      <div className={styles.bannerText}>
        <h2 id={bannerId}>Cookie и аналитика</h2>
        <p>С вашего согласия Яндекс Метрика поможет нам понять, как пользуются сайтом. Без согласия аналитика не включается, а формы продолжают работать. <Link href="/cookies">Подробнее о cookie</Link></p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.choice} onClick={() => save(false)} data-button-reveal="off">Только необходимые</button>
        <button type="button" className={styles.choice} onClick={() => save(true)} data-button-reveal="off">Разрешить аналитику</button>
        <button type="button" className={styles.details} onClick={() => setOpened(true)} data-button-reveal="off">Настройки cookie</button>
      </div>
    </aside>}
    <p className={styles.announcement} role="status" aria-live="polite">{savedNotice}</p>
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId} aria-describedby={descriptionId} data-lenis-prevent
      onClose={() => setOpened(false)} onCancel={() => setOpened(false)}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className={styles.panel}>
        <button type="button" className={styles.close} onClick={close} aria-label="Закрыть настройки cookie" data-button-reveal="off">×</button>
        <h2 ref={titleRef} id={titleId} tabIndex={-1}>Настройки cookie</h2>
        <p id={descriptionId} className={styles.intro}>Вы решаете, разрешать ли аналитику. Этот выбор не влияет на возможность связаться с нами или отправить заявку.</p>
        {savedNotice.startsWith("Браузер") && <p className={styles.storageNotice}>{savedNotice}</p>}
        <section className={styles.category} aria-labelledby={`${titleId}-necessary`}>
          <div className={styles.categoryHeading}><h3 id={`${titleId}-necessary`}>Необходимые данные</h3><span>Всегда доступны</span></div>
          <p>Сохраняют выбранные настройки на 180 дней. Для входа сотрудников в служебную часть сайта используется отдельный cookie сессии.</p>
        </section>
        <section className={styles.category} aria-labelledby={`${titleId}-analytics`}>
          <div className={styles.categoryHeading}><h3 id={`${titleId}-analytics`}>Яндекс Метрика</h3><span>{available && consent?.analytics ? "Разрешена" : "Отключена"}</span></div>
          {available
            ? <p>Помогает оценивать посещаемость сайта. Данные введённых форм, телефон и электронная почта в счётчик не передаются. Вебвизор и карты кликов отключены.</p>
            : <p>Аналитика сейчас не включена. Сайт не загружает счётчик Метрики. Когда аналитика станет доступна, для её включения потребуется ваш отдельный выбор.</p>}
        </section>
        <p className={styles.note}>Отказ прекращает дальнейший сбор и удаляет доступные сайту аналитические cookie. Он не отменяет обработку, которая уже произошла. Для обращения по ранее собранным данным: <a href="mailto:help@posadmin.ru">help@posadmin.ru</a>.</p>
        <p className={styles.links}><Link href="/cookies" onClick={close}>Политика использования cookie</Link><Link href="/privacy" onClick={close}>Политика обработки данных</Link></p>
        <div className={styles.actions}>
          <button type="button" className={styles.choice} onClick={() => save(false)} data-button-reveal="off">Только необходимые</button>
          {available && <button type="button" className={styles.choice} onClick={() => save(true)} data-button-reveal="off">Разрешить аналитику</button>}
        </div>
      </div>
    </dialog>
  </>;
}
