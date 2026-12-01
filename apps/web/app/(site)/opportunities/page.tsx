import type { Metadata } from "next";
import { opportunitiesApi } from "@/lib/api";
import { toDisplayOpportunity } from "@/lib/adapters";
import { OpportunitiesListing } from "@/components/opportunities/OpportunitiesListing";

export const metadata: Metadata = {
  title: "Opportunities",
  description: "PhD, postdoctoral, internship, and engineering opportunities at MEDIATRON.",
};

export default async function OpportunitiesPage() {
  const opportunities = (await opportunitiesApi.list()).map(toDisplayOpportunity);

  return <OpportunitiesListing opportunities={opportunities} />;
}
