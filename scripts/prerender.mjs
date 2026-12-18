import { createServer } from "vite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const webRoot = path.join(root, "web");
const vite = await createServer({
  root: webRoot,
  configFile: path.join(webRoot, "vite.config.ts"),
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

function escAttr(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildSeoHtml(template, page, bodyHtml, jsonLd) {
  let out = template;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${escAttr(page.seo.title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"[\s\S]*?\/>/,
    `<meta name="description" content="${escAttr(page.seo.description)}" />`,
  );
  out = out.replace(
    /<meta\s+name="keywords"[\s\S]*?\/>/,
    `<meta name="keywords" content="${escAttr(page.seo.keywords)}" />`,
  );
  out = out.replace(
    /<link\s+rel="canonical"[^>]*\/>/,
    `<link rel="canonical" href="${escAttr(page.canonical)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:url"[^>]*\/>/,
    `<meta property="og:url" content="${escAttr(page.canonical)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:title"[^>]*\/>/,
    `<meta property="og:title" content="${escAttr(page.seo.ogTitle)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:description"[^>]*\/>/,
    `<meta property="og:description" content="${escAttr(page.seo.ogDescription)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:title"[^>]*\/>/,
    `<meta name="twitter:title" content="${escAttr(page.seo.twitterTitle)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:description"[^>]*\/>/,
    `<meta name="twitter:description" content="${escAttr(page.seo.twitterDescription)}" />`,
  );
  out = out.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n${jsonLd}\n    </script>`,
  );
  const marker = '<div id="root"></div>';
  if (!out.includes(marker)) throw new Error(`root placeholder missing for ${page.slug}`);
  return out.replace(marker, `<div id="root">${bodyHtml}</div>`);
}

try {
  const mod = await vite.ssrLoadModule("/src/entry-server.tsx");
  const indexPath = path.join(webRoot, "dist/index.html");
  const template = readFileSync(indexPath, "utf8");
  const marker = '<div id="root"></div>';
  if (!template.includes(marker)) throw new Error("root placeholder missing");

  // 1. Prerender homepage
  const homeHtml = mod.render("/");
  if (!homeHtml.includes("Download for Chrome &amp; Edge (v1.0.0)") && !homeHtml.includes("Download for Chrome & Edge (v1.0.0)")) {
    throw new Error("prerender missed the download button");
  }
  if (!homeHtml.includes('id="preferences"')) throw new Error("prerender missed preferences");
  writeFileSync(indexPath, template.replace(marker, `<div id="root">${homeHtml}</div>`));
  console.log("prerendered homepage");

  // 2. Prerender 4 SEO calculator pages
  for (const page of mod.SEO_PAGES) {
    const bodyHtml = mod.render(page.path);
    const jsonLd = mod.buildSeoJsonLd(page);
    const fullHtml = buildSeoHtml(template, page, bodyHtml, jsonLd);
    writeFileSync(path.join(webRoot, "dist", `${page.slug}.html`), fullHtml);
    console.log(`prerendered ${page.path}`);
  }
} finally {
  await vite.close();
}
