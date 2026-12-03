import { LegalDocumentPage } from "@/components/legal-document-page";
import { LEGAL_DOCUMENTS } from "@/lib/legal-content";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Политика обработки персональных данных",
  description: "Как ИП Кимряков Александр Сергеевич обрабатывает и защищает данные посетителей Posadmin: заявки, получатели, сроки хранения и обращения по вопросам персональных данных.",
  path: "/privacy",
});

export default function PrivacyPage() { return <LegalDocumentPage document={LEGAL_DOCUMENTS.privacy} />; }
