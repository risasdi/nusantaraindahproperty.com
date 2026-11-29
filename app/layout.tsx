import type { Metadata, Viewport } from "next";
import { Cinzel, Montserrat } from "next/font/google";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PropertyChatBot from "@/components/PropertyChatBot";
import PublicChrome from "@/components/PublicChrome";
import MetaPixel from "@/components/MetaPixel";
import AnalyticsPageTracker from "@/components/AnalyticsPageTracker";
import { getSiteSettings, SITE_URL } from "@/lib/site-settings";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cinzel",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-montserrat",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#070D0C",
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = settings.company_name;
  const description = `${settings.company_name} menyediakan hunian premium, vila, dan properti investasi yang elegan dan strategis dengan program KPR DP 0%.`;
  const defaultOgImage =
    "/images/Cluster-Sukamukti-Islamic-type45/Tampak-Depan-Rumah.png";

  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: {
      canonical: "/",
    },
    openGraph: {
      title,
      description,
      url: "/",
      siteName: settings.company_name,
      locale: "id_ID",
      images: [
        {
          url: defaultOgImage,
          alt: `${settings.company_name} - Hunian Premium & KPR DP 0%`,
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [defaultOgImage],
    },
    icons: {
      icon: [
        {
          url: "/images/logo/logo-10-32.png?v=4",
          sizes: "32x32",
          type: "image/png",
        },
        {
          url: "/images/logo/logo-10.png?v=4",
          sizes: "512x512",
          type: "image/png",
        },
      ],
      apple: [
        {
          url: "/images/logo/logo-10-180.png?v=4",
          sizes: "180x180",
        },
      ],
    },
  };
}

// Synchronous pre-paint script to apply persisted theme without FOUC (defaults to Dark Mode)
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("nip_theme");var next=(t==="light"||t==="dark")?t:"dark";var r=document.documentElement;r.setAttribute("data-theme",next);r.classList.remove("dark","light");r.classList.add(next);var m=document.querySelector('meta[name="theme-color"]');if(m){m.setAttribute("content",next==="light"?"#F8F7F4":"#070D0C");}}catch(e){}})();`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const settings = await getSiteSettings();

  return (
    <html
      lang="id"
      data-theme="dark"
      className={`dark ${cinzel.variable} ${montserrat.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <MetaPixel />
        <AnalyticsPageTracker />
        <PublicChrome
          navbar={<Navbar />}
          footer={<Footer settings={settings} />}
          floatingWidget={
            <PropertyChatBot
              whatsappNumber={settings.whatsapp_number}
              companyName={settings.company_name}
            />
          }
        >
          {children}
        </PublicChrome>
      </body>
    </html>
  );
}
