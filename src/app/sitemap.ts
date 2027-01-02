import type { MetadataRoute } from "next";
import { SITE_URL } from "./data";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    {
      // The reel. It covers the work in a line or two each, so the recruiter
      // view is still the page a query about the work should land on.
      url: `${SITE_URL}/`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      // Every role, project and metric in prose. This is the one a search
      // result should point at, so it takes top priority over the home
      // page that links to it.
      url: `${SITE_URL}/galaxy/`,
      lastModified,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      // The video editor.
      url: `${SITE_URL}/studio/`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];
}
