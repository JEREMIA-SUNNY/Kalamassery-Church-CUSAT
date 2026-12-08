import type { Metadata } from "next";
import { SlideBuilder } from "@/components/slides/SlideBuilder";
import { getSettings } from "@/lib/auth";

export const metadata: Metadata = { title: "Create Slides" };

export default async function SlidesPage() {
  const settings = await getSettings();
  return <SlideBuilder groupName={settings?.groupName ?? "Prayer Group"} />;
}
