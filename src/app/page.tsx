import { SITE_URL } from "./data";
import NightPage from "./night/Night";

export const metadata = {
  alternates: { canonical: `${SITE_URL}/` },
};

export default function Home() {
  return <NightPage />;
}
