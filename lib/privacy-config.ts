/** Public legal settings shared by pages and form submissions. */
export const LEGAL_DOCUMENT_VERSION = "2026-12-07.2";
export const LEGAL_DOCUMENT_DATE = "7 декабря 2026 года";
export const COOKIE_POLICY_VERSION = "2026-12-03";
export const COOKIE_POLICY_DATE = "3 декабря 2026 года";
export const PERSONAL_DATA_CONSENT_VERSION = LEGAL_DOCUMENT_VERSION;
export const PERSONAL_DATA_CONSENT_URL = "https://posadmin.ru/personal-data-consent";
export const LEAD_RETENTION_DAYS = 180;

export const PRIVACY_OPERATOR = {
  name: "Индивидуальный предприниматель Кимряков Александр Сергеевич",
  shortName: "ИП Кимряков Александр Сергеевич",
  inn: "501305826728",
  ogrnip: "315504000000628",
  contactAddress: "353900, Краснодарский край, г. Новороссийск, ул. Видова, д. 4, офис 7",
  email: "help@posadmin.ru",
  website: "https://posadmin.ru",
} as const;

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Политика обработки данных" },
  { href: "/personal-data-consent", label: "Согласие на обработку данных" },
  { href: "/cookies", label: "Политика cookies" },
] as const;
