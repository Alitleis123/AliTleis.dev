import type { Metadata } from "next";
import { Suspense } from "react";
import Studio from "./Studio";
import FeaturedEdit from "./FeaturedEdit";

export const metadata: Metadata = {
  title: "Ali Tleis · Editing suite",
  description:
    "Watch Ali Tleis's Attack on Titan edit, compare it with the source shots, or explore his engineering portfolio on a timeline.",
  alternates: { canonical: "/studio/" },
};

export default function StudioPage() {
  return (
    <Suspense fallback={<FeaturedEdit />}>
      <Studio />
    </Suspense>
  );
}
