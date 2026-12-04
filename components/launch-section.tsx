"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type SyntheticEvent } from "react";
import { LAUNCH_CONCEPTS, type LaunchConcept } from "@/lib/launch-concepts";
import {
  PROJECT_CAPABILITIES, PROJECT_EQUIPMENT, PROJECT_REGISTER_LIMIT_NOTE, PROJECT_SCOPE_WORKS,
  getDefaultProjectSelection, type ProjectCapabilityId, type ProjectWorkId,
} from "@/lib/project-scope";
import { LaunchContactForm } from "./launch-contact-form";
import { RevealLines, RevealWords, SectionReveal, useScrollReveal } from "./marketing-ui";
import { UiIcon } from "./ui-icon";
import { WorkplaceCount } from "./workplace-count";
import ui from "./marketing.module.css";
import styles from "./launch-section.module.css";

const compactWizardQuery = "(width < 768px)";
const mobileSteps = ["venue", "equipment", "works", "contacts"] as const;
const desktopSteps = ["venue", "works", "contacts"] as const;
type LaunchStep = (typeof mobileSteps)[number];
const stepLabels = { venue: "Заведение", equipment: "Техника", works: "Работы", contacts: "Контакты" };

function subscribeToCompactWizard(onChange: () => void) {
  const media = window.matchMedia(compactWizardQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isCompactWizard() {
  return window.matchMedia(compactWizardQuery).matches;
}

function keepFormVisible(event: SyntheticEvent<HTMLDivElement>) {
  if (event.target instanceof Element && event.target.closest("input,button,select,textarea,label,summary")) {
    event.currentTarget.dataset.scrollReplay = "off";
  }
}

export function LaunchSection() {
  const [step, setStep] = useState<LaunchStep>("venue");
  const [furthestStep, setFurthestStep] = useState(0);
  const [returningToStep, setReturningToStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);
  const [selection, setSelection] = useState(getDefaultProjectSelection);
  const compact = useSyncExternalStore(subscribeToCompactWizard, isCompactWizard, () => false);
  const steps = compact ? mobileSteps : desktopSteps;
  const visibleStep = !compact && step === "equipment" ? "venue" : step;
  const activePanel = visibleStep === "venue" || visibleStep === "equipment" ? "setup" : visibleStep;
  const equipmentOnly = visibleStep === "equipment";
  const stepIndex = steps.findIndex((id) => id === visibleStep);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const descriptionRef = useScrollReveal<HTMLParagraphElement>({ after: headingRef });
  const wizardRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useScrollReveal<HTMLDivElement>({ motion: "lift", blur: false, after: descriptionRef });
  const firstVisitStep = returningToStep ? null : visibleStep;
  const formatHeadingRef = useScrollReveal<HTMLHeadingElement>({ after: surfaceRef, active: firstVisitStep === "venue", animateOnMount: true });
  const formatRevealRef = useScrollReveal<HTMLElement>({ motion: "lift", blur: false, sequence: true, after: formatHeadingRef, active: firstVisitStep === "venue", animateOnMount: true });
  const equipmentHeadingRef = useScrollReveal<HTMLHeadingElement>({ after: surfaceRef, active: firstVisitStep === "equipment", animateOnMount: true });
  const equipmentRevealRef = useScrollReveal<HTMLElement>({ motion: "lift", blur: false, sequence: true, after: equipmentHeadingRef, active: firstVisitStep === "equipment", animateOnMount: true });
  const worksHeadingRef = useScrollReveal<HTMLHeadingElement>({ after: surfaceRef, active: firstVisitStep === "works", animateOnMount: true });
  const worksRevealRef = useScrollReveal<HTMLElement>({ motion: "lift", blur: false, sequence: true, after: worksHeadingRef, active: firstVisitStep === "works", animateOnMount: true });
  const contactRevealRef = useScrollReveal<HTMLDivElement>({ motion: "lift", sequence: true, after: surfaceRef, active: firstVisitStep === "contacts", animateOnMount: true });
  const moveFocus = useRef(false);
  const countId = useId();

  useEffect(() => {
    const wizard = wizardRef.current;
    if (!wizard || !moveFocus.current) return;
    const frame = requestAnimationFrame(() => {
      moveFocus.current = false;
      const heading = wizard.querySelector<HTMLElement>(`#launch-step-title-${activePanel}`);
      if (wizard.getBoundingClientRect().top < 84 || (heading && heading.getBoundingClientRect().bottom > window.innerHeight)) {
        wizard.scrollIntoView({ block: "start", behavior: "instant" });
      }
      heading?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [activePanel, visibleStep]);

  const goToStep = (nextStep: LaunchStep | undefined) => {
    if (!nextStep || nextStep === visibleStep || submitting || complete) return;
    const nextPosition = mobileSteps.indexOf(nextStep);
    moveFocus.current = true;
    setReturningToStep(nextPosition <= furthestStep);
    setFurthestStep((current) => Math.max(current, nextPosition));
    setStep(nextStep);
  };
  const goToNextStep = () => goToStep(steps[stepIndex + 1]);
  const goToPreviousStep = () => goToStep(steps[stepIndex - 1]);

  const changeConcept = (conceptId: LaunchConcept["id"]) => {
    setSelection((current) => ({ ...current, conceptId }));
  };

  const toggleWork = (id: ProjectWorkId, checked: boolean) => setSelection((current) => ({
    ...current,
    selectedWorkIds: checked ? [...new Set([...current.selectedWorkIds, id])] : current.selectedWorkIds.filter((value) => value !== id),
  }));

  const toggleCapability = (id: ProjectCapabilityId, checked: boolean) => setSelection((current) => ({
    ...current,
    selectedCapabilityIds: checked ? [...new Set([...(current.selectedCapabilityIds ?? []), id])] : (current.selectedCapabilityIds ?? []).filter((value) => value !== id),
  }));

  const progressText = complete ? "Анкета отправлена" : `Шаг ${stepIndex + 1} из ${steps.length}`;
  const getStepLabel = (id: LaunchStep) => compact && id === "venue" ? "Формат" : stepLabels[id];

  return (
    <section id="launch" className={`${ui.section} ${styles.section}`} aria-labelledby="launch-title">
      <div className={ui.shell}>
        <div className={`${ui.sectionHeader} ${styles.headingRow}`}>
          <SectionReveal>
            <p className={ui.eyebrow}>Проект · автоматизация</p>
            <h2 ref={headingRef} id="launch-title" className={ui.heading}>Запрос проекта r_keeper</h2>
          </SectionReveal>
          <p ref={descriptionRef} className={ui.lead} data-scroll-reveal=""><RevealLines>Выберите формат заведения, укажите оборудование и нужные работы. Менеджер подготовит смету и отправит её выбранным способом.</RevealLines></p>
        </div>

        <div className={styles.wizard} ref={wizardRef} onClickCapture={keepFormVisible} onChangeCapture={keepFormVisible} onFocusCapture={keepFormVisible}>
          <div ref={surfaceRef} className={styles.wizardSurface} data-scroll-reveal="" aria-hidden="true" />
          <SectionReveal className={styles.progress} after={surfaceRef} motion="lift" blur={false}>
            <div
              className={styles.progressLabel}
              role="progressbar"
              aria-label="Заполнение анкеты"
              aria-valuemin={0}
              aria-valuemax={steps.length}
              aria-valuenow={stepIndex + 1}
              aria-valuetext={complete ? progressText : `${progressText}. ${getStepLabel(visibleStep)}`}
            >{progressText}</div>
            <nav aria-label="Этапы анкеты">
              <ol className={styles.progressList}>
                {steps.map((id, index) => {
                  const current = !complete && id === visibleStep;
                  const visited = complete || mobileSteps.indexOf(id) <= furthestStep;
                  return (
                    <li key={id}>
                      <button
                        className={styles.progressStep}
                        data-button-reveal="off"
                        type="button"
                        aria-current={current ? "step" : undefined}
                        aria-controls={`launch-step-${id === "venue" || id === "equipment" ? "setup" : id}`}
                        data-state={current ? "current" : visited ? "visited" : "next"}
                        data-filled={index <= stepIndex || complete}
                        disabled={current || !visited || submitting || complete}
                        onClick={() => goToStep(id)}
                      >
                        <span className={styles.progressTrack} aria-hidden="true" />
                        <span className={styles.progressCaption}>
                          <span className={styles.stepNumber} aria-hidden="true">
                            {visited && !current ? <UiIcon name="check" size={13} /> : index + 1}
                          </span>
                          {getStepLabel(id)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </SectionReveal>

          <div className={styles.panels} data-step-return={returningToStep ? "" : undefined}>
            <section id="launch-step-setup" ref={equipmentOnly ? equipmentRevealRef : formatRevealRef} className={`${styles.stage} ${styles.formatStage}`} inert={activePanel !== "setup"} aria-labelledby="launch-step-title-setup" data-scroll-reveal="">
              <h3 ref={equipmentOnly ? equipmentHeadingRef : formatHeadingRef} id="launch-step-title-setup" className={styles.stageTitle} tabIndex={-1} data-scroll-reveal="">
                <RevealWords>{equipmentOnly ? "Какое оборудование нужно?" : "Каким будет ваше заведение?"}</RevealWords>
              </h3>
              <div className={styles.setupGrid} data-setup-step={equipmentOnly ? "equipment" : "venue"}>
                <fieldset className={styles.setupGroup} data-setup-group="equipment" inert={compact && !equipmentOnly} aria-describedby={`${countId}-equipment-hint`}>
                  <legend className={compact ? styles.srOnly : undefined} data-reveal-item={compact ? undefined : ""}>Оборудование</legend>
                  <p id={`${countId}-equipment-hint`} className={styles.setupHint} data-reveal-item="">Укажите количество.</p>
                  <div className={styles.equipmentList}>
                    {PROJECT_EQUIPMENT.map(({ id, label, hint, min, max }) => (
                      <WorkplaceCount
                        key={id}
                        id={`${countId}-${id}`}
                        name={id}
                        className={styles.equipmentRow}
                        label={label}
                        description={hint}
                        value={selection[id]}
                        min={min}
                        max={max}
                        limitNote={id === "registers" || id === "waiterStations" ? PROJECT_REGISTER_LIMIT_NOTE : undefined}
                        onChange={(quantity) => setSelection((current) => ({ ...current, [id]: quantity }))}
                        revealItem
                        revealButtons={false}
                      />
                    ))}
                  </div>
                </fieldset>
                <fieldset className={styles.setupGroup} data-setup-group="venue" inert={equipmentOnly}>
                  <legend className={compact ? styles.srOnly : undefined} data-reveal-item={compact ? undefined : ""}>Формат заведения</legend>
                  <p className={styles.setupHint} data-reveal-item="">Выберите концепцию — учтём её при подготовке сметы.</p>
                  <div className={styles.concepts}>
                    {LAUNCH_CONCEPTS.map((item) => (
                      <label key={item.id} className={styles.concept} data-reveal-item="">
                        <input type="radio" name="launch-concept" value={item.id} checked={item.id === selection.conceptId} onChange={() => changeConcept(item.id)} aria-labelledby={`${countId}-${item.id}-name`} aria-describedby={`${countId}-${item.id}-hint`} />
                        <span className={styles.radioMark} aria-hidden="true" />
                        <span className={styles.optionCopy}>
                          <span className={styles.optionTitle} id={`${countId}-${item.id}-name`}>{item.label}</span>
                          <span className={styles.optionHint} id={`${countId}-${item.id}-hint`}>{item.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
              <div className={styles.actions} data-reveal-item="" data-button-group="">
                {equipmentOnly && (
                  <button type="button" className={`${ui.secondary} ${styles.back}`} aria-label="Назад" onClick={goToPreviousStep}>
                    <UiIcon name="chevron-down" size={16} className="rotate-90" />
                    <span className={styles.backLabel}>Назад</span>
                  </button>
                )}
                <button type="button" className={ui.primary} onClick={goToNextStep}>Далее <UiIcon name="arrow-right" /></button>
              </div>
            </section>

            <section id="launch-step-works" ref={worksRevealRef} className={styles.stage} inert={activePanel !== "works"} aria-labelledby="launch-step-title-works" data-scroll-reveal="">
              <h3 ref={worksHeadingRef} id="launch-step-title-works" className={styles.stageTitle} tabIndex={-1} data-scroll-reveal=""><RevealWords>Какие работы нужны?</RevealWords></h3>
              <fieldset className={styles.workList}>
                <legend className={styles.srOnly}>Работы по автоматизации заведения</legend>
                {PROJECT_SCOPE_WORKS.map((work) => {
                  const checked = selection.selectedWorkIds.includes(work.id);
                  return (
                    <label key={work.id} className={styles.work} data-reveal-item="">
                      <input type="checkbox" name="project-work" value={work.id} checked={checked} onChange={(event) => toggleWork(work.id, event.target.checked)} aria-labelledby={`${countId}-${work.id}-name`} aria-describedby={`${countId}-${work.id}-description`} />
                      <span className={styles.checkMark} aria-hidden="true">{checked && <UiIcon name="check" />}</span>
                      <span className={styles.optionCopy}>
                        <span className={styles.optionTitle} id={`${countId}-${work.id}-name`}>{work.title}</span>
                        <span className={styles.optionHint} id={`${countId}-${work.id}-description`}>{work.description}</span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>
              <fieldset className={styles.capabilities}>
                <legend data-reveal-item="">Дополнительные возможности</legend>
                <div className={styles.capabilityChoices} data-reveal-item="" data-button-group="">
                  {PROJECT_CAPABILITIES.map((capability) => (
                    <label key={capability.id} className={styles.capability} data-button-reveal="">
                      <input type="checkbox" name="project-capability" value={capability.id} checked={selection.selectedCapabilityIds?.includes(capability.id) ?? false} onChange={(event) => toggleCapability(capability.id, event.target.checked)} />
                      <span>{capability.title}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className={styles.actions} data-reveal-item="" data-button-group="">
                <button type="button" className={`${ui.secondary} ${styles.back}`} aria-label="Назад" onClick={goToPreviousStep}>
                  <UiIcon name="chevron-down" size={16} className="rotate-90" />
                  <span className={styles.backLabel}>Назад</span>
                </button>
                <button type="button" className={ui.primary} onClick={goToNextStep}>Далее <UiIcon name="arrow-right" /></button>
              </div>
            </section>

            <div ref={contactRevealRef} className={styles.stage} inert={activePanel !== "contacts"} data-scroll-reveal="">
              <LaunchContactForm
                selection={selection}
                active={activePanel === "contacts"}
                onBack={goToPreviousStep}
                onComplete={() => setComplete(true)}
                onPendingChange={setSubmitting}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
