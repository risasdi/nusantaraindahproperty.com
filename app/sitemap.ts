import type { MetadataRoute } from "next";
import { getAllPublicPropertyEntries } from "@/lib/properties";
import { SITE_URL } from "@/lib/site-settings";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const propertyEntries = await getAllPublicPropertyEntries();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/kpr`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/cluster-sukamukti-islamic`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
  ];

  const dynamicPropertyRoutes: MetadataRoute.Sitemap = propertyEntries.map(
    (entry) => ({
      url: `${SITE_URL}${entry.href}`,
      lastModified: entry.lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    })
  );

  return [...staticRoutes, ...dynamicPropertyRoutes];
}
