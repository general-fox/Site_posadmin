import Link from "next/link";

/** Keep consent separate from the informational privacy policy and analytics choice. */
export function ConsentNotice() {
  return <span>
    Я даю <Link href="/personal-data-consent" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: "3px" }}>согласие на обработку персональных данных</Link>.
    {" "}<Link href="/privacy" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: "3px" }}>Политика обработки данных</Link>.
  </span>;
}
