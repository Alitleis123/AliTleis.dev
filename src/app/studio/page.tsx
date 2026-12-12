import type { Metadata } from "next";
import { Suspense } from "react";
import Studio from "./Studio";
import FeaturedEdit from "./FeaturedEdit";

export const metadata: Metadata = {
  title: "Ali Tleis · Editing suite",
  description:
    "Watch Ali Tleis's Attack on Titan edit, compare it with the source shots, or play a 75-second portfolio reel with seven chapters.",
  alternates: { canonical: "/studio/" },
};

export default function StudioPage() {
  return (
    <Suspense fallback={<FeaturedEdit />}>
      <Studio />
    </Suspense>
  );
}
