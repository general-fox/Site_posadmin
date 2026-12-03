import { SiteHeader } from "@/components/site-header";
import { HeroSection } from "@/components/hero-section";
import { SpecialistsSection } from "@/components/specialists-section";
import { FullPageParallax } from "@/components/full-page-parallax";
import { SupportPricingSection } from "@/components/support-pricing-section";
import { ProductsSection } from "@/components/products-section";
import { LaunchSection } from "@/components/launch-section";
import { buildPageMetadata, SITE_DESCRIPTION, SITE_URL } from "@/lib/seo";
import { JsonLd } from "@/components/json-ld";
import { getPricingSnapshot } from "@/lib/pricing-store";
import { PricingProvider } from "@/components/pricing-provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Автоматизация ресторанов и сопровождение r_keeper",
  description: SITE_DESCRIPTION,
  path: "/",
});

// Run before hydration so a reload does not first paint the browser's saved position.
const resetScrollOnReload = `
  (() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    if (navigation?.type !== "reload" || location.hash || !("scrollRestoration" in history)) return;

    const restoreMode = history.scrollRestoration;
    history.scrollRestoration = "manual";
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    window.addEventListener("pageshow", () => {
      requestAnimationFrame(() => { history.scrollRestoration = restoreMode; });
    }, { once: true });
  })();
`;

export default function HomePage() {
  const pricing = getPricingSnapshot();
  return (
    <PricingProvider initialSnapshot={pricing}>
    <script dangerouslySetInnerHTML={{ __html: resetScrollOnReload }} />
    <JsonLd data={{
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${SITE_URL}/#page`,
      url: SITE_URL,
      name: "Автоматизация ресторанов и сопровождение r_keeper",
      description: SITE_DESCRIPTION,
      inLanguage: "ru-RU",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
    }} />
    <FullPageParallax header={<SiteHeader />}>
      <div data-header-surface="light" className="hero-surface relative flex w-full flex-col bg-[var(--hero-background)]">
        <HeroSection />
      </div>
      <SupportPricingSection />
      <LaunchSection />
      <ProductsSection />
      <SpecialistsSection />
    </FullPageParallax>
    </PricingProvider>
  );
}
