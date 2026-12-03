/** Keep consent separate from the informational privacy policy and analytics choice. */
export function ConsentNotice() {
  return <span>
    Я даю <a href="/personal-data-consent" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: "3px" }}>согласие на обработку персональных данных</a>.
    {" "}<a href="/privacy" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: "3px" }}>Политика обработки данных</a>.
  </span>;
}
