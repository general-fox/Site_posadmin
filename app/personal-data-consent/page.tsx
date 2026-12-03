import { LegalDocumentPage } from "@/components/legal-document-page";
import { LEGAL_DOCUMENTS } from "@/lib/legal-content";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Согласие на обработку персональных данных",
  description: "Отдельное согласие на обработку данных при отправке заявки на сайте Posadmin: цели, состав данных, срок обработки, передача и порядок отзыва согласия.",
  path: "/personal-data-consent",
});

export default function ConsentPage() { return <LegalDocumentPage document={LEGAL_DOCUMENTS.consent} />; }
