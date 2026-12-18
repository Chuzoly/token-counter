import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, unlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "extension/dist");
const manifestPath = path.join(dist, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

if (manifest.manifest_version !== 3) throw new Error("manifest is not MV3");
if (!manifest.content_scripts?.[0]?.matches?.includes("https://grok.com/*")) {
  throw new Error("grok.com match missing");
}

function referencedFiles(value, acc = []) {
  if (typeof value === "string" && /\.(js|html|png|css|json)$/.test(value) && !value.includes("*") && !value.startsWith("http")) {
    acc.push(value);
  } else if (Array.isArray(value)) value.forEach((item) => referencedFiles(item, acc));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => referencedFiles(item, acc));
  return acc;
}

for (const file of ["manifest.json", "content.js", "background.js", "popup.html", ...referencedFiles(manifest)]) {
  if (!existsSync(path.join(dist, file))) throw new Error(`extension dist missing ${file}`);
}

const content = readFileSync(path.join(dist, "content.js"), "utf8");
if (content.includes("api.openai.com") || content.includes("api.anthropic.com")) {
  throw new Error("content script must not call provider APIs");
}

const zipName = "token-counter-extension-v1.0.0.zip";
const webDir = path.join(root, "web/public/downloads");
mkdirSync(webDir, { recursive: true });

const webZip = path.join(webDir, zipName);
const artifactZip = path.join("/opt/cursor/artifacts", zipName);
if (existsSync(webZip)) unlinkSync(webZip);
execSync(`zip -r -X ${JSON.stringify(webZip)} .`, { cwd: dist });
try {
  mkdirSync("/opt/cursor/artifacts", { recursive: true });
  copyFileSync(webZip, artifactZip);
} catch {
  console.log("artifacts dir not writable; skipped copy to " + artifactZip);
}

execSync(`unzip -t ${JSON.stringify(webZip)}`, { stdio: "inherit" });
const tmp = mkdtempSync(path.join(os.tmpdir(), "token-counter-"));
try {
  execSync(`unzip -q ${JSON.stringify(webZip)} -d ${JSON.stringify(tmp)}`);
  if (!existsSync(path.join(tmp, "manifest.json"))) throw new Error("manifest.json is not at the zip root");
  if (readdirSync(tmp).includes("dist")) throw new Error("zip contains a dist folder");
  const unzipped = JSON.parse(readFileSync(path.join(tmp, "manifest.json"), "utf8"));
  for (const file of referencedFiles(unzipped)) {
    if (!existsSync(path.join(tmp, file))) throw new Error(`zip missing ${file}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(`zip ok ${webZip} (${statSync(webZip).size} bytes)`);
