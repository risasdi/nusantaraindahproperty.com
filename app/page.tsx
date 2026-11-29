import SplashScreen from "@/components/SplashScreen";
import HeroSection from "@/components/HeroSection";
import AboutSection from "@/components/AboutSection";
import FeaturedPropertiesSection from "@/components/FeaturedPropertiesSection";
import StatsSection from "@/components/StatsSection";
import FaqSection from "@/components/FaqSection";
import ContactSection from "@/components/ContactSection";
import SocialSection from "@/components/SocialSection";
import { buildFaqJsonLd, FAQ_ITEMS } from "@/data/faq";
import {
  getFeaturedProperties,
  getPropertyTypeOptions,
} from "@/lib/properties";
import { getSiteSettings, SITE_URL } from "@/lib/site-settings";

export default async function HomePage() {
  const [featuredProperties, typeOptions, siteSettings] = await Promise.all([
    getFeaturedProperties(),
    getPropertyTypeOptions(),
    getSiteSettings(),
  ]);

  const faqJsonLd = buildFaqJsonLd(FAQ_ITEMS);
  const sameAs = [
    siteSettings.instagram_url,
    siteSettings.tiktok_url,
    siteSettings.facebook_url,
  ].filter(Boolean);

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    name: siteSettings.company_name,
    url: SITE_URL,
    logo: `${SITE_URL}/images/logo/logo-10.png`,
    telephone: `+${siteSettings.whatsapp_number}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: siteSettings.office_address,
      addressRegion: "Jawa Barat",
      addressCountry: "ID",
    },
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };

  return (
    <main
      id="main-content"
      className="bg-[var(--bg-page)] text-[var(--text-primary)]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <SplashScreen />
      <HeroSection />
      <FeaturedPropertiesSection
        properties={featuredProperties}
        typeOptions={typeOptions}
      />
      <AboutSection />
      <StatsSection />
      <FaqSection items={FAQ_ITEMS} />
      <ContactSection settings={siteSettings} />
      <SocialSection
        instagramUrl={siteSettings.instagram_url}
        tiktokUrl={siteSettings.tiktok_url}
        facebookUrl={siteSettings.facebook_url}
      />
    </main>
  );
}
