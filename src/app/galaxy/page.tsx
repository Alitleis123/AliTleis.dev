import type { Metadata } from "next";
import Contact from "../components/sections/Contact";
import Intro from "../components/sections/Intro";
import OffClock from "../components/sections/OffClock";
import Projects from "../components/sections/Projects";
import Resume from "../components/sections/Resume";
import Stack from "../components/sections/Stack";
import Timeline from "../components/sections/Timeline";

// Its own canonical. Inheriting the layout's "/" told search engines this page
// was a copy of the home page, when it is the page a result should land on.
export const metadata: Metadata = {
  title: "Ali Tleis · Software developer",
  alternates: { canonical: "/galaxy/" },
};

/**
 * The reading view.
 *
 * Scrolling is a thing every visitor already knows how to do, so this is the
 * one to send anybody who is screening rather than browsing. The bare domain
 * opens on the home page, and this sits one click behind it.
 */
export default function Galaxy() {
  return (
    <div className="reading relative mx-auto min-h-screen max-w-[1120px] px-5 text-[#f6f4f0] sm:px-8">
      <Intro />
      <Timeline />
      <Projects />
      <Stack />
      <OffClock />
      <Resume />
      <Contact />
    </div>
  );
}
