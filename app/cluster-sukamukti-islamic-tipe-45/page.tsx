import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PropertyDetailView from "@/components/PropertyDetailView";
import {
  buildPropertyMetadata,
  getPropertyDetailBySlug,
} from "@/lib/properties";

const SLUG = "cluster-sukamukti-islamic-tipe-45";

export async function generateMetadata(): Promise<Metadata> {
  const property = await getPropertyDetailBySlug(SLUG);
  if (property) return buildPropertyMetadata(property);
  return {
    title: "Cluster Sukamukti Islamic Tipe 45 | Nusantara Indah Property",
    description: "Detail rumah Tipe 45 Cluster Sukamukti Islamic.",
  };
}

export default async function ClusterSukamuktiTipe45Page() {
  const property = await getPropertyDetailBySlug(SLUG);
  if (!property) notFound();
  return <PropertyDetailView property={property} />;
}
