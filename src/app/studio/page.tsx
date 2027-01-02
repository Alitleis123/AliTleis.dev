import type { Metadata } from "next";
import Suite from "./Suite";

export const metadata: Metadata = {
  title: "Ali Tleis · Editing suite",
  description: "A video editor that runs in your browser. Recut the raw footage from Ali Tleis's Attack on Titan edit, add effects, compare it to the original and save it as a video.",
  alternates: { canonical: "/studio/" },
};

export default function StudioPage() {
  return <Suite />;
}
