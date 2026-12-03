export const COOKIE_CONSENT_KEY = "posadmin.cookie-consent.v1";
export const COOKIE_CONSENT_VERSION = "2026-12-03";
export const COOKIE_SETTINGS_EVENT = "posadmin:cookie-settings";
export const COOKIE_CONSENT_TTL_MS = 180 * 24 * 60 * 60 * 1000;

export type CookieConsent = {
  version: typeof COOKIE_CONSENT_VERSION;
  analytics: boolean;
  updatedAt: number;
  expiresAt: number;
};

/** Invalid, stale or future-dated preferences never enable analytics. */
export function parseCookieConsent(raw: string | null, now = Date.now()): CookieConsent | null {
  if (!raw || !Number.isFinite(now)) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const item = value as Record<string, unknown>;
    if (item.version !== COOKIE_CONSENT_VERSION || typeof item.analytics !== "boolean"
      || typeof item.updatedAt !== "number" || !Number.isSafeInteger(item.updatedAt)
      || typeof item.expiresAt !== "number" || !Number.isSafeInteger(item.expiresAt)
      || item.updatedAt < 0 || item.updatedAt > now || item.expiresAt <= now
      || item.expiresAt - item.updatedAt !== COOKIE_CONSENT_TTL_MS) return null;
    return { version: COOKIE_CONSENT_VERSION, analytics: item.analytics, updatedAt: item.updatedAt, expiresAt: item.expiresAt };
  } catch { return null; }
}

export function createCookieConsent(analytics: boolean, now = Date.now()): CookieConsent {
  return { version: COOKIE_CONSENT_VERSION, analytics, updatedAt: now, expiresAt: now + COOKIE_CONSENT_TTL_MS };
}

export function readCookieConsent(): CookieConsent | null {
  try { return parseCookieConsent(window.localStorage.getItem(COOKIE_CONSENT_KEY)); }
  catch { return null; }
}

export function getMetrikaId(value: string | undefined): number | null {
  if (!value || !/^[1-9]\d{0,14}$/.test(value.trim())) return null;
  const id = Number(value.trim());
  return Number.isSafeInteger(id) ? id : null;
}

export function isAnalyticsEnvironment(origin: string, production: boolean, reviewDemo: boolean): boolean {
  return production && !reviewDemo && (origin === "https://posadmin.ru" || origin === "https://www.posadmin.ru");
}

export function openCookieSettings(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT));
}

/** Only known public pages are reported, without query strings, hashes or titles. */
export function analyticsPagePath(pathname: string): string | null {
  return pathname === "/" || pathname === "/contacts" ? pathname : null;
}

type MetrikaFunction = ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number };
type MetrikaWindow = Window & { ym?: MetrikaFunction };
type AnalyticsRun = { stop: () => void; page: (pathname: string) => void };
let activeRun: AnalyticsRun | null = null;
const SCRIPT_ID = "posadmin-metrika-consented";

/** Remove our accessible first-party analytics cookies; never touch admin/session cookies. */
export function clearMetrikaCookies(): void {
  if (typeof document === "undefined") return;
  const names = document.cookie.split(";").map((entry) => entry.trim().split("=")[0]).filter((name) => /^_ym_[a-zA-Z0-9_]+$/.test(name));
  const domains = ["", window.location.hostname, `.${window.location.hostname}`, "posadmin.ru", ".posadmin.ru"];
  const paths = new Set(["/", window.location.pathname]);
  for (const name of names) for (const domain of new Set(domains)) for (const path of paths) {
    document.cookie = `${name}=; Max-Age=0; Path=${path}; SameSite=Lax${domain ? `; Domain=${domain}` : ""}${window.location.protocol === "https:" ? "; Secure" : ""}`;
  }
}

export function stopMetrika(): void {
  activeRun?.stop();
  activeRun = null;
  clearMetrikaCookies();
}

export function recordAnalyticsPage(pathname: string): void {
  activeRun?.page(pathname);
}

/** Called only after explicit consent; the callback also guards delayed script execution. */
export function startMetrika(counterId: number, isStillAllowed: () => boolean): () => void {
  activeRun?.stop();
  activeRun = null;
  if (typeof window === "undefined" || getMetrikaId(String(counterId)) !== counterId || !isStillAllowed()
    || !isAnalyticsEnvironment(window.location.origin, process.env.NODE_ENV === "production", process.env.NEXT_PUBLIC_REVIEW_DEMO === "true")) return () => {};
  const analyticsWindow = window as MetrikaWindow;
  let cancelled = false;
  let initialized = false;
  let lastPath: string | null = null;
  let pendingPath = analyticsPagePath(window.location.pathname);
  const stub: MetrikaFunction = (...args) => { if (!cancelled) (stub.a ??= []).push(args); };
  stub.l = Date.now();
  // This integration owns the sole counter. Do not initialize any previously queued events.
  analyticsWindow.ym = stub;
  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.async = true;
  script.src = "https://mc.yandex.ru/metrika/tag.js";
  script.referrerPolicy = "origin";
  const run: AnalyticsRun = {
    page(pathname) {
      pendingPath = analyticsPagePath(pathname);
      if (cancelled || !initialized || !isStillAllowed() || !pendingPath || pendingPath === lastPath) return;
      const referer = lastPath ? `${window.location.origin}${lastPath}` : "";
      lastPath = pendingPath;
      analyticsWindow.ym?.(counterId, "hit", `${window.location.origin}${pendingPath}`, { referer, title: "Posadmin" });
    },
    stop() {
      if (cancelled) return;
      cancelled = true;
      script.onload = null;
      script.onerror = null;
      script.remove();
      stub.a = [];
      if (initialized) {
        try { analyticsWindow.ym?.(counterId, "destruct"); } catch { /* A blocked counter must not prevent revocation. */ }
      }
      if (analyticsWindow.ym?.a) analyticsWindow.ym.a.length = 0;
      delete analyticsWindow.ym;
      if (activeRun === run) activeRun = null;
      clearMetrikaCookies();
    },
  };
  script.onload = () => {
    if (cancelled || !isStillAllowed()) { run.stop(); return; }
    initialized = true;
    analyticsWindow.ym?.(counterId, "init", {
      defer: true,
      clickmap: false,
      trackLinks: false,
      trackHash: false,
      accurateTrackBounce: true,
      webvisor: false,
      ecommerce: false,
      childIframe: false,
      sendTitle: false,
    });
    if (pendingPath) run.page(pendingPath);
  };
  script.onerror = () => run.stop();
  activeRun = run;
  document.head.appendChild(script);
  return () => run.stop();
}
