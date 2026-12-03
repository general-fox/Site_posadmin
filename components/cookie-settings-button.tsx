"use client";

import { openCookieSettings } from "@/lib/cookie-consent";

export function CookieSettingsButton({ className }: { className?: string }) {
  return <button type="button" className={className} onClick={openCookieSettings} data-button-reveal="off">Настройки cookies</button>;
}
