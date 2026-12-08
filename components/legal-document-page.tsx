import type { ReactNode } from "react";
import Link from "next/link";
import { Breadcrumbs, ServicePageFrame } from "./service-page-frame";
import { CookieSettingsButton } from "./cookie-settings-button";
import { JsonLd } from "./json-ld";
import type { LegalDocument } from "@/lib/legal-content";
import { COOKIE_POLICY_DATE, COOKIE_POLICY_VERSION, LEGAL_DOCUMENT_DATE, LEGAL_DOCUMENT_VERSION, LEGAL_LINKS } from "@/lib/privacy-config";
import { SITE_URL } from "@/lib/seo";
import styles from "./legal-document-page.module.css";

function readableLinks(text: string): ReactNode {
  return text.split(/(https?:\/\/[^\s]+|help@posadmin\.ru)/g).map((part, index) => {
    if (part === "help@posadmin.ru") return <a key={index} href={`mailto:${part}`}>{part}</a>;
    if (!/^https?:\/\//.test(part)) return part;
    const href = part.replace(/[.,;:!?»)]*$/, "");
    const tail = part.slice(href.length);
    const internal = href.startsWith(`${SITE_URL}/`);
    return <span key={index}>
      {internal
        ? <Link href={href.slice(SITE_URL.length)}>{href}</Link>
        : <a href={href} target="_blank" rel="noopener noreferrer">{href}</a>}
      {tail}
    </span>;
  });
}

export function LegalDocumentPage({ document }: { document: LegalDocument }) {
  const isCookiePolicy = document.slug === "/cookies";
  return <div className={styles.page}>
    <ServicePageFrame page="other">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", "@id": `${SITE_URL}${document.slug}#page`, url: `${SITE_URL}${document.slug}`, name: document.title, inLanguage: "ru-RU", isPartOf: { "@id": `${SITE_URL}/#website` }, about: { "@id": `${SITE_URL}/#organization` } }} />
      <div className={styles.shell}>
        <header className={styles.header}>
          <Breadcrumbs items={[{ name: "Главная", path: "/" }, { name: document.title, path: document.slug }]} />
          <p className={styles.eyebrow}>Правовая информация</p>
          <h1>{document.title}</h1>
          <div className={styles.revision}>
            <p>Дата редакции: {isCookiePolicy ? COOKIE_POLICY_DATE : LEGAL_DOCUMENT_DATE}</p>
            <p>Версия: {isCookiePolicy ? COOKIE_POLICY_VERSION : LEGAL_DOCUMENT_VERSION}</p>
          </div>
          <div className={styles.intro}>{document.intro.map((paragraph, index) => <p key={index}>{readableLinks(paragraph)}</p>)}</div>
          {isCookiePolicy && <CookieSettingsButton className={styles.settings} />}
        </header>
        <div className={styles.layout}>
          <nav className={styles.contents} aria-label="Содержание документа">
            <p>Содержание</p>
            <ol>{document.sections.map((section) => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}</ol>
          </nav>
          <article className={styles.body} aria-label={document.title}>
            {document.sections.map((section) => <section key={section.id} id={section.id} className={styles.section} aria-labelledby={`${section.id}-title`}>
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              {section.paragraphs?.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{readableLinks(paragraph)}</p>)}
              {section.items && <ul>{section.items.map((item, itemIndex) => <li key={itemIndex}>{readableLinks(item)}</li>)}</ul>}
              {section.table && <div className={styles.tableScroll} role="region" aria-label={section.title} tabIndex={0}>
                <table><thead><tr>{section.table.headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead>
                  <tbody>{section.table.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{readableLinks(cell)}</td>)}</tr>)}</tbody>
                </table>
              </div>}
            </section>)}
          </article>
        </div>
        <nav className={styles.related} aria-label="Правовые документы">
          {LEGAL_LINKS.map((link) => <Link key={link.href} href={link.href} aria-current={link.href === document.slug ? "page" : undefined}>{link.label}</Link>)}
        </nav>
      </div>
    </ServicePageFrame>
  </div>;
}
