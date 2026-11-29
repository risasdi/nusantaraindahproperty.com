import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PropertyDetailView from "@/components/PropertyDetailView";
import {
  buildPropertyMetadata,
  getPropertyDetailBySlug,
} from "@/lib/properties";

const SLUG = "villa-resik";

export async function generateMetadata(): Promise<Metadata> {
  const property = await getPropertyDetailBySlug(SLUG);
  if (property) return buildPropertyMetadata(property);
  return {
    title: "Villa Resik | Nusantara Indah Property",
    description: "Detail Villa Resik dari Nusantara Indah Property.",
  };
}

export default async function VillaResikPage() {
  const property = await getPropertyDetailBySlug(SLUG);
  if (!property) notFound();
  return <PropertyDetailView property={property} />;
}
