"use client";

import { AnimatedDetails } from "./animated-details";
import { ConsentNotice } from "./consent-notice";
import { PERSONAL_DATA_CONSENT_VERSION } from "@/lib/privacy-config";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import { useScrollReveal } from "./marketing-ui";
import { UiIcon } from "./ui-icon";
import { AnimatedSelect } from "./animated-select";
import ui from "./marketing.module.css";
import styles from "./callback-dialog.module.css";
import { getCalculationSummary, type CalculationSelection } from "@/lib/calculation-request";
import { getProjectCalculation } from "@/lib/project-calculation";
import { formatCashRegisters, type ProjectEstimateSelection } from "@/lib/project-estimate";
import { usePricing } from "./pricing-provider";
import { DEMO_FORM_NOTICE, IS_REVIEW_DEMO } from "@/lib/demo-mode";
import type { CallbackSpecialist } from "@/lib/callback-specialist";
import { isPricingSnapshot, type PricingSnapshot } from "@/lib/pricing-snapshot";
import { MAX_ONLINE_WORKPLACES } from "@/lib/workplace-count";
import { formatRussianPhone, RUSSIAN_PHONE_PREFIX } from "@/lib/russian-phone";
import {
  CALLBACK_HOURS_LABEL,
  getCallbackDateError,
  getCallbackSlots,
  getMoscowDateTime,
  getNextCallbackSlot,
  validateCallbackSchedule,
} from "@/lib/callback-schedule";

type CallbackDialogProps = {
  onClose: () => void;
  open: boolean;
  calculation?: CalculationSelection;
  projectEstimate?: ProjectEstimateSelection;
  chooseSpecialist?: boolean;
};

export function CallbackDialog({ onClose, open, calculation, projectEstimate, chooseSpecialist = false }: CallbackDialogProps) {
  const { snapshot, updateSnapshot } = usePricing();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const closeAttempt = useRef<symbol | null>(null);
  const submittingRef = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const phoneHintId = useId();
  const scheduleHintId = useId();
  const timeId = useId();
  const scheduleErrorId = useId();
  const [present, setPresent] = useState(false);
  const [scheduleNow, setScheduleNow] = useState<Date | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const formRef = useScrollReveal<HTMLFormElement>({
    active: (open || present) && !submitted, motion: "lift", blur: false, sequence: true, animateOnMount: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [contactSoon, setContactSoon] = useState(true);
  const [phone, setPhone] = useState(RUSSIAN_PHONE_PREFIX);
  const [specialist, setSpecialist] = useState<CallbackSpecialist | "">(chooseSpecialist ? "" : "manager");
  const summary = calculation ? getCalculationSummary(calculation, snapshot.config) : null;
  const projectSummary = projectEstimate ? getProjectCalculation(projectEstimate) : null;
  const dateError = !contactSoon && scheduleNow ? getCallbackDateError(selectedDate, scheduleNow) : null;
  const availableTimes = scheduleNow ? getCallbackSlots(selectedDate, scheduleNow) : [];
  const formatPrice = (value: number) => `${value.toLocaleString("ru-RU")} ₽`;
  const preview = summary ? {
    label: "Выбранное сопровождение",
    title: summary.productName,
    total: formatPrice(summary.monthlyTotal),
    period: "/мес.",
    meta: `Рабочих мест: ${summary.workplaceCount}${summary.locationLabel ? ` · ${summary.locationLabel}` : ""}`,
    items: [
      ...summary.modules.map((module) => ({ name: module.name, price: `${formatPrice(module.monthlyPrice)}/мес.` })),
      ...(summary.onsiteByRequest ? [{ name: "Выездное сопровождение", price: "По запросу" }] : []),
    ],
  } : projectSummary ? {
    label: "Расчёт запуска предприятия",
    title: "Расчёт автоматизации",
    total: formatPrice(projectSummary.estimate.total),
    period: "",
    meta: `${projectSummary.estimate.concept.label} · ${formatCashRegisters(projectSummary.estimate.registers)}`,
    items: projectSummary.estimate.items.map((item) => ({ name: item.title, price: formatPrice(item.total) })),
  } : null;

  const beginClose = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog?.open || closeAttempt.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.close();
      return;
    }

    const attempt = Symbol();
    closeAttempt.current = attempt;
    dialog.setAttribute("data-closing", "");

    const finish = () => {
      if (closeAttempt.current === attempt && dialog.open) dialog.close();
    };
    const fade = panelRef.current?.getAnimations?.().find(animation =>
      "transitionProperty" in animation && animation.transitionProperty === "opacity");
    // Keep the backdrop, focus trap and contents in the top layer until they fade.
    if (fade) void fade.finished.then(finish, finish);
    else finish();
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!open) {
      beginClose();
      return;
    }

    closeAttempt.current = null;
    dialog.removeAttribute("data-closing");
    if (!dialog.open) {
      const now = new Date();
      const nextSlot = getNextCallbackSlot(now);

      setSubmitted(false);
      setSubmitting(false);
      submittingRef.current = false;
      setSubmitError("");
      setContactSoon(true);
      setPhone(RUSSIAN_PHONE_PREFIX);
      setSpecialist(chooseSpecialist ? "" : "manager");
      setScheduleNow(now);
      setSelectedDate(nextSlot.date);
      setSelectedTime(nextSlot.time);
      dialog.showModal();
      setPresent(true);
      const frame = window.requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [open, chooseSpecialist, beginClose]);

  useEffect(() => {
    if (!present) return;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [present]);

  useEffect(() => {
    if (!open || !submitted) return;
    const frame = window.requestAnimationFrame(() => titleRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open, submitted]);

  const closeDialog = () => {
    if (!submittingRef.current) beginClose();
  };

  const handleNativeClose = () => {
    if (dialogRef.current?.open) return;
    closeAttempt.current = null;
    setPresent(false);
    onClose();
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) closeDialog();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (closeAttempt.current || submittingRef.current) return;
    if (IS_REVIEW_DEMO) { setSubmitError(DEMO_FORM_NOTICE); return; }
    if (!specialist) {
      setSubmitError("Выберите, с кем хотите поговорить.");
      return;
    }
    if ((calculation !== undefined && !summary) || (projectEstimate !== undefined && !projectSummary) || (calculation !== undefined && projectEstimate !== undefined)) {
      setSubmitError("Не удалось проверить расчёт. Закройте форму и выберите услуги заново.");
      return;
    }
    const formData = new FormData(event.currentTarget);
    // Keep the submitted slot and the confirmation tied to the same state.
    // A native select may display its first option when an expired value is removed.
    const date = contactSoon ? "" : selectedDate;
    const time = contactSoon ? "" : selectedTime;

    if (!contactSoon) {
      const now = new Date();
      setScheduleNow(now);
      const scheduleError = validateCallbackSchedule(date, time, now);
      if (scheduleError) {
        if (!getCallbackSlots(date, now).includes(time)) setSelectedTime("");
        setSubmitError(scheduleError);
        return;
      }
    }

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError("");

    try {
      const response = await fetch("/api/callback", {
        body: JSON.stringify({
          specialist,
          contactSoon,
          date,
          personalDataConsent:
            formData.get("personalDataConsent") === "on",
          personalDataConsentVersion: PERSONAL_DATA_CONSENT_VERSION,
          phone,
          time,
          website: formData.get("website") || "",
          ...(summary ? { calculation: summary.selection, pricingRevision: snapshot.revision } : {}),
          ...(projectSummary ? { projectEstimate: projectSummary.selection } : {}),
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
        signal: AbortSignal.timeout(15_000),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string; ok?: boolean; snapshot?: PricingSnapshot }
        | null;

      if (response.status === 409 && isPricingSnapshot(result?.snapshot)) updateSnapshot(result.snapshot);
      if (!response.ok || !result?.ok) {
        throw new Error(result?.error || "Не удалось отправить заявку.");
      }

      setSubmitted(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")
          ? "Не удалось подтвердить отправку. Проверьте соединение и попробуйте ещё раз."
          : error instanceof Error
          ? error.message
          : "Не удалось отправить заявку. Попробуйте ещё раз.",
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const showScheduleFields = () => {
    const now = new Date();
    setScheduleNow(now);
    // Switching modes should not discard a future slot the visitor chose.
    if (validateCallbackSchedule(selectedDate, selectedTime, now)) {
      const nextSlot = getNextCallbackSlot(now);
      setSelectedDate(nextSlot.date);
      setSelectedTime(nextSlot.time);
    }
    setContactSoon(false);
  };

  return (
    <dialog
      data-button-motion="fade"
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      className={styles.dialog}
      data-lenis-prevent
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
      onClick={handleBackdropClick}
      onClose={handleNativeClose}
      ref={dialogRef}
    >
      {open || present ? (
        <div className={styles.panel} ref={panelRef}>
          <button
            aria-label="Закрыть окно"
            data-button-reveal="off"
            className={styles.close}
            disabled={submitting}
            onClick={closeDialog}
            type="button"
          >
            <UiIcon name="close" />
          </button>

          {submitted ? (
            <div className={styles.success} role="status">
              <span className={styles.successIcon} aria-hidden="true">
                <UiIcon name="check" size={24} />
              </span>
              <p className={ui.eyebrow}>Спасибо за обращение</p>
              <h2 className={styles.title} id={titleId} ref={titleRef} tabIndex={-1}>Заявка принята</h2>
              <p className={styles.description} id={descriptionId}>
                {specialist === "technical"
                  ? "Заявка на звонок технического специалиста принята. Мы свяжемся с вами по указанному номеру."
                  : contactSoon
                  ? "Менеджер свяжется с вами в ближайшее рабочее время: по будням с 10:00 до 19:00 МСК."
                  : `Передали менеджеру удобное время звонка: ${new Date(`${selectedDate}T12:00:00+03:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "Europe/Moscow" })}, ${selectedTime} МСК.`}
                {preview ? " Ваш расчёт приложен к заявке." : ""}
              </p>
              <button
                className={`${ui.primary} ${styles.submit}`}
                onClick={closeDialog}
                type="button"
              >
                Готово
              </button>
            </div>
          ) : (
            <form ref={formRef} onSubmit={handleSubmit} aria-busy={submitting}>
              <label className={styles.honeypot} aria-hidden="true">
                Не заполняйте это поле
                <input
                  autoComplete="off"
                  name="website"
                  tabIndex={-1}
                  type="text"
                />
              </label>
              <header data-stage-entry="">
                <p className={`${ui.eyebrow} ${styles.eyebrow}`}>{chooseSpecialist ? "Обратный звонок" : "Связь с менеджером"}</p>
                <h2 className={styles.title} id={titleId} ref={titleRef} tabIndex={-1}>
                  {chooseSpecialist ? "Кто вам нужен?" : preview ? "Обсудим ваш расчёт" : "Когда вам удобно поговорить?"}
                </h2>
                <p className={styles.description} id={descriptionId}>
                  {IS_REVIEW_DEMO ? "Демонстрация формы: данные не отправляются. Для проверки можно использовать вымышленный номер." : chooseSpecialist ? "Выберите специалиста и оставьте номер. Передадим запрос нужной команде." : preview ? "Расчёт отправится менеджеру вместе с заявкой." : "Оставьте номер и выберите удобное время — мы свяжемся с вами и обсудим вашу задачу."}
                </p>
              </header>

              {chooseSpecialist ? (
                <fieldset className={styles.specialists} disabled={submitting} data-stage-entry="">
                  <legend className={styles.label}>С кем хотите поговорить</legend>
                  <div className={styles.specialistChoices}>
                    <label className={`${styles.choice} ${styles.specialistChoice}`}>
                      <input type="radio" name="specialist" value="manager" checked={specialist === "manager"} required onChange={() => { setSpecialist("manager"); setSubmitError(""); }} />
                      <span><strong>Менеджер</strong><span>Проект, тарифы и подключение</span></span>
                    </label>
                    <label className={`${styles.choice} ${styles.specialistChoice}`}>
                      <input type="radio" name="specialist" value="technical" checked={specialist === "technical"} required onChange={() => { setSpecialist("technical"); setSubmitError(""); }} />
                      <span><strong>Технический специалист</strong><span>Кассы, r_keeper и IT-вопросы</span></span>
                    </label>
                  </div>
                  <p className={styles.specialistHint} aria-live="polite">
                    {specialist === "manager" ? "Менеджер перезвонит в рабочее время: по будням с 10:00 до 19:00 МСК." : specialist === "technical" ? "Передадим запрос технической команде. Специалист перезвонит по готовности." : "Заявку можно оставить в любое время."}
                  </p>
                </fieldset>
              ) : null}

              {preview ? (
                <section className={styles.calculation} aria-label={preview.label} data-stage-entry="">
                  <div className={styles.calculationHeading}>
                    <p>{preview.title}</p>
                    <p className={styles.calculationTotal}>{preview.total}{preview.period && <span>{preview.period}</span>}</p>
                  </div>
                  <p className={styles.calculationMeta}>{preview.meta}</p>
                  {summary?.workplaceCount === MAX_ONLINE_WORKPLACES && <p className={styles.calculationMeta}>Если рабочих мест больше {MAX_ONLINE_WORKPLACES}, назовите их количество менеджеру во время звонка.</p>}
                  <AnimatedDetails className={styles.calculationDetails}>
                    <summary data-button-reveal="off"><UiIcon name="chevron-down" size={14} />{projectSummary ? "Состав работ" : "Состав услуг"}</summary>
                    <ul>{preview.items.map((item) => (
                      <li key={item.name}><span>{item.name}</span><span>{item.price}</span></li>
                    ))}</ul>
                  </AnimatedDetails>
                  {projectSummary && projectSummary.estimate.capabilities.length > 0 && <div className={styles.calculationExtras}>
                    <p>Индивидуальный расчёт</p>
                    <ul>{projectSummary.estimate.capabilities.map(({ id, title }) => <li key={id}>{title}</li>)}</ul>
                    <p>Стоимость не включена в сумму расчёта.</p>
                  </div>}
                </section>
              ) : null}

              <label className={styles.phoneField} data-stage-entry="">
                <span className={styles.label}>Номер телефона</span>
                <input
                  aria-describedby={phoneHintId}
                  autoComplete="tel"
                  className={styles.fieldControl}
                  disabled={submitting}
                  inputMode="tel"
                  maxLength={18}
                  name="phone"
                  onChange={(event) => {
                    event.currentTarget.setCustomValidity("");
                    setPhone(formatRussianPhone(event.currentTarget.value));
                  }}
                  onInvalid={(event) => {
                    event.currentTarget.setCustomValidity(
                      "Введите российский номер полностью: +7 (999) 123-45-67",
                    );
                  }}
                  pattern={"\\+7 \\(\\d{3}\\) \\d{3}-\\d{2}-\\d{2}"}
                  required
                  title="Введите российский номер полностью: +7 (999) 123-45-67"
                  type="tel"
                  value={phone}
                />
                <span className={styles.hint} id={phoneHintId}>
                  Например, +7 (999) 123-45-67
                </span>
              </label>

              {!chooseSpecialist ? <fieldset className={styles.timing} disabled={submitting} data-stage-entry="">
                <legend className={styles.label}>Когда позвонить</legend>
                <div className={styles.choices}>
                  <label className={styles.choice}>
                    <input
                      checked={contactSoon}
                      name="callbackTiming"
                      onChange={() => { setContactSoon(true); setSubmitError(""); }}
                      type="radio"
                      value="soon"
                    />
                    <span>В ближайшее время</span>
                  </label>
                  <label className={styles.choice}>
                    <input
                      checked={!contactSoon}
                      name="callbackTiming"
                      onChange={() => { showScheduleFields(); setSubmitError(""); }}
                      type="radio"
                      value="scheduled"
                    />
                    <span>Выбрать дату</span>
                  </label>
                </div>
                <p className={styles.scheduleHint} id={scheduleHintId}>
                  <span aria-hidden={!contactSoon}>{CALLBACK_HOURS_LABEL}. Заявку можно оставить в любое время.</span>
                  <span aria-hidden={contactSoon}>{CALLBACK_HOURS_LABEL}. Выберите удобное время звонка.</span>
                </p>
              </fieldset> : null}

              {!chooseSpecialist && (
                <div className={styles.scheduleFold} data-expanded={!contactSoon} inert={contactSoon} aria-hidden={contactSoon}>
                  <div className={styles.scheduleClip}>
                    <div className={styles.schedule}>
                      <label>
                        <span className={styles.label}>Удобная дата</span>
                        <input
                          className={styles.fieldControl}
                          aria-describedby={`${scheduleHintId}${dateError ? ` ${scheduleErrorId}` : ""}`}
                          aria-invalid={Boolean(dateError)}
                          disabled={contactSoon || submitting}
                          min={scheduleNow ? getMoscowDateTime(scheduleNow).date : undefined}
                          name="date"
                          onChange={(event) => {
                            const nextDate = event.currentTarget.value;
                            const now = new Date();
                            setScheduleNow(now);
                            setSelectedDate(nextDate);
                            const slots = getCallbackSlots(nextDate, now);
                            if (!slots.includes(selectedTime)) setSelectedTime(slots[0] || "");
                            setSubmitError("");
                          }}
                          required
                          type="date"
                          value={selectedDate}
                        />
                      </label>
                      <div className={styles.timeField}>
                        <label htmlFor={timeId} className={styles.label}>Время по Москве</label>
                        <AnimatedSelect
                          id={timeId} label="Время по Москве"
                          options={[
                            { value: "", label: availableTimes.length === 0 ? "Нет доступного времени" : "Выберите время" },
                            ...availableTimes.map(time => ({ value: time, label: time })),
                          ]}
                          className={styles.fieldControl}
                          describedBy={scheduleHintId}
                          disabled={contactSoon || submitting || availableTimes.length === 0}
                          name="time"
                          onChange={(time) => { setSelectedTime(time); setSubmitError(""); }}
                          onFocus={() => {
                            const now = new Date();
                            setScheduleNow(now);
                            const slots = getCallbackSlots(selectedDate, now);
                            if (!slots.includes(selectedTime)) setSelectedTime(slots[0] || "");
                          }}
                          required
                          value={selectedTime}
                        />
                      </div>
                      {dateError ? <p className={styles.scheduleError} id={scheduleErrorId} role="status">{dateError}</p> : null}
                    </div>
                  </div>
                </div>
              )}
              <label className={styles.consent} data-stage-entry="">
                <input
                  name="personalDataConsent"
                  disabled={submitting}
                  required
                  type="checkbox"
                />
                <ConsentNotice />
              </label>

              {submitError ? (
                <p
                  className={styles.error}
                  role="alert"
                >
                  {submitError}
                </p>
              ) : null}

              <button
                className={`${ui.primary} ${styles.submit}`}
                disabled={submitting}
                aria-busy={submitting}
                type="submit"
                data-stage-entry=""
                data-button-reveal="off"
              >
                {submitting ? "Отправляем…" : chooseSpecialist ? "Запросить звонок" : "Оставить заявку"}
                {!submitting && <UiIcon name="arrow-right" />}
              </button>
            </form>
          )}
        </div>
      ) : null}
    </dialog>
  );
}
