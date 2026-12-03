import type { Metadata } from "next";
import { DesignSystemShowcase } from "@/components/design-system/design-system-showcase";

export const metadata: Metadata = {
  title: "Design System — Trending Autopsy",
  description:
    "Interactive visual inspection route for Trending Autopsy colors, typography, spacing, Observable Plot curves, and Vaul drawers.",
};

export default function DesignSystemPage() {
  return <DesignSystemShowcase />;
}
