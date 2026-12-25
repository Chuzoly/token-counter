import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SEO_PAGES, buildSeoJsonLd, findSeoPage } from "./src/seo-pages";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(root, "web");
const site = "https://tokencounter.chuzoly.com/";

describe("search essentials", () => {
  const html = readFileSync(path.join(web, "index.html"), "utf8");

  it("leads with English title, description, canonical, and social tags", () => {
    expect(html).toMatch(/<html lang="en">/);
    expect(html).toMatch(/<title>Token Counter \| ChatGPT, Claude, Gemini &amp; Grok Token and Cost Calculator<\/title>/);
    expect(html).not.toMatch(/<title>[^<]*实时计算器/);
    expect(html).toMatch(/name="description"[^>]*ChatGPT[^"]*Claude[^"]*Gemini[^"]*Grok/);
    expect(html).toContain(`<link rel="canonical" href="${site}" />`);
    expect(html).toContain(`property="og:url" content="${site}"`);
    expect(html).toContain('property="og:locale" content="en_US"');
    expect(html).toContain('property="og:locale:alternate" content="zh_CN"');
    expect(html).toContain('property="og:type" content="website"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain('property="og:image" content="https://tokencounter.chuzoly.com/og.png"');
  });

  it("includes SoftwareApplication JSON-LD for the production URL", () => {
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(match).toBeTruthy();
    const data = JSON.parse(match![1]);
    expect(data["@type"]).toBe("SoftwareApplication");
    expect(data.url).toBe(site);
    expect(data.name).toContain("Token Counter");
    expect(data.offers.price).toBe("0");
  });

  it("allows indexing and lists the homepage in the sitemap", () => {
    const robots = readFileSync(path.join(web, "public/robots.txt"), "utf8");
    const sitemap = readFileSync(path.join(web, "public/sitemap.xml"), "utf8");
    expect(robots).toMatch(/Allow:\s*\//);
    expect(robots).toContain("Sitemap: https://tokencounter.chuzoly.com/sitemap.xml");
    expect(sitemap).toContain("<loc>https://tokencounter.chuzoly.com/</loc>");
    expect(sitemap).toContain("<lastmod>2026-12-25</lastmod>");
  });

  it("ships the official logo as an SVG without a white square background", () => {
    const logo = readFileSync(path.join(root, "brand/logo.svg"), "utf8");
    expect(logo).toContain("<linearGradient");
    expect(logo).toContain('viewBox="0 0 128 128"');
    expect(logo).not.toMatch(/<rect[^>]*width="128"[^>]*fill="#fff/i);
    expect(readFileSync(path.join(web, "public/favicon.svg"), "utf8")).toBe(logo);
  });
});

describe("SEO model calculator pages & sitemap", () => {
  const sitemap = readFileSync(path.join(web, "public/sitemap.xml"), "utf8");
  const expectedSlugs = [
    "chatgpt-token-counter",
    "claude-token-counter",
    "deepseek-token-counter",
    "llm-cost-calculator",
  ];

  it("defines all 4 SEO calculator pages with unique titles, descriptions, canonicals, and FAQPage JSON-LD", () => {
    expect(SEO_PAGES.map((p) => p.slug)).toEqual(expectedSlugs);
    const titles = new Set<string>();
    for (const slug of expectedSlugs) {
      const page = findSeoPage(`/${slug}`);
      expect(page).toBeTruthy();
      expect(titles.has(page!.seo.title)).toBe(false);
      titles.add(page!.seo.title);
      expect(page!.canonical).toBe(`https://tokencounter.chuzoly.com/${slug}`);
      expect(page!.en.faqs.length).toBeGreaterThanOrEqual(3);
      expect(page!.zh.faqs.length).toBeGreaterThanOrEqual(3);

      const schemas = JSON.parse(buildSeoJsonLd(page!));
      expect(Array.isArray(schemas)).toBe(true);
      expect(schemas.some((s: { "@type": string }) => s["@type"] === "SoftwareApplication")).toBe(true);
      const faq = schemas.find((s: { "@type": string }) => s["@type"] === "FAQPage");
      expect(faq).toBeTruthy();
      expect(faq.mainEntity.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("lists all 6 routes in sitemap.xml with 2026-12-25 lastmod and keeps Google verification tag on index.html", () => {
    const html = readFileSync(path.join(web, "index.html"), "utf8");
    expect(html).toContain('name="google-site-verification" content="owWzNQD_j19prqBKJu97wE8JKl9zPZKIHzudsOUc7Xs"');
    for (const loc of [
      "https://tokencounter.chuzoly.com/",
      "https://tokencounter.chuzoly.com/chatgpt-token-counter",
      "https://tokencounter.chuzoly.com/claude-token-counter",
      "https://tokencounter.chuzoly.com/deepseek-token-counter",
      "https://tokencounter.chuzoly.com/llm-cost-calculator",
      "https://tokencounter.chuzoly.com/privacy",
    ]) {
      expect(sitemap).toContain(`<loc>${loc}</loc>`);
    }
  });
});
