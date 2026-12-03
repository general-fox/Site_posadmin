import { LegalDocumentPage } from "@/components/legal-document-page";
import { LEGAL_DOCUMENTS } from "@/lib/legal-content";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Политика использования cookies",
  description: "Необходимые данные браузера и необязательная аналитика на сайте Posadmin. Назначение cookies, сроки хранения, выбор аналитики и изменение настроек.",
  path: "/cookies",
});

export default function CookiesPage() { return <LegalDocumentPage document={LEGAL_DOCUMENTS.cookies} />; }
