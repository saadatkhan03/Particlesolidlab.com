import type { MetadataRoute } from "next";
import coveredElements from "../public/database/covered-elements.json";

export const dynamic = "force-static";

const siteUrl = "https://www.particlesolidlab.com";
const lastModified = new Date("2026-07-31");
const databaseLastModified = new Date("2026-12-13");

const routes = [
  { path: "", priority: 1, changeFrequency: "monthly" },
  { path: "/research", priority: 0.9, changeFrequency: "monthly" },
  { path: "/publications", priority: 0.9, changeFrequency: "monthly" },
  { path: "/software", priority: 0.8, changeFrequency: "monthly" },
  { path: "/about", priority: 0.8, changeFrequency: "yearly" },
  { path: "/contact", priority: 0.7, changeFrequency: "yearly" },
  { path: "/electron-transport", priority: 0.8, changeFrequency: "yearly" },
  { path: "/geometry", priority: 0.8, changeFrequency: "yearly" },
  { path: "/uncertainty", priority: 0.8, changeFrequency: "yearly" },
  { path: "/fenial", priority: 0.8, changeFrequency: "yearly" },
  { path: "/im3d", priority: 0.8, changeFrequency: "yearly" },
  { path: "/im3d/tutorials", priority: 0.8, changeFrequency: "monthly" },
  { path: "/mentoring", priority: 0.5, changeFrequency: "yearly" },
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const sitePages = routes.map(({ path, priority, changeFrequency }) => ({
    url: `${siteUrl}${path}`,
    lastModified: ["/im3d", "/im3d/tutorials", "/software"].includes(path)
      ? new Date("2026-12-21") : lastModified,
    changeFrequency,
    priority,
  }));
  const databasePages: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/database/`, lastModified: databaseLastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/database/Fe_review.html`, lastModified: databaseLastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/database/Mo/Mo_review.html`, lastModified: databaseLastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/database/W/W_review.html`, lastModified: databaseLastModified, changeFrequency: "monthly", priority: 0.6 },
    ...coveredElements.map((symbol) => ({
      url: `${siteUrl}/database/elements/${symbol}.html`,
      lastModified: databaseLastModified,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
  return [...sitePages, ...databasePages];
}
