import type { Metadata } from "next";
import { SITE_URL } from "../data";
import Moved from "./Moved";

/** The editing suite is part of the home page now. Links people saved still get there. */
export const metadata: Metadata = {
  title: "Ali Tleis · Editing suite",
  robots: { index: false },
  alternates: { canonical: `${SITE_URL}/` },
};

export default function StudioPage() {
  return <Moved />;
}
