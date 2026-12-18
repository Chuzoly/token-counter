import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function squirclePath(size = 128, n = 5, inset = 0.55) {
  const center = size / 2;
  const radius = center - inset;
  const steps = 96;
  const points = [];
  for (let i = 0; i < steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const sx = ct < 0 ? -1 : 1;
    const sy = st < 0 ? -1 : 1;
    points.push([
      (center + sx * radius * Math.abs(ct) ** (2 / n)).toFixed(2),
      (center + sy * radius * Math.abs(st) ** (2 / n)).toFixed(2),
    ]);
  }
  return `M ${points[0][0]} ${points[0][1]} ${points
    .slice(1)
    .map((point) => `L ${point[0]} ${point[1]}`)
    .join(" ")} Z`;
}

function ringPath(cx, cy, radius, gapDegrees, centerDegrees) {
  const half = ((gapDegrees / 2) * Math.PI) / 180;
  const center = (centerDegrees * Math.PI) / 180;
  const point = (phi) => [cx + radius * Math.cos(phi), cy + radius * Math.sin(phi)];
  const [x1, y1] = point(center + half);
  const [x2, y2] = point(center - half);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 1 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function logoSvg() {
  const shape = squirclePath();
  const ring = ringPath(64, 64, 38.5, 32, -45);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="Token Counter">
  <defs>
    <linearGradient id="tc-logo-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1A0F5C"/>
      <stop offset="46%" stop-color="#3224C2"/>
      <stop offset="100%" stop-color="#573FED"/>
    </linearGradient>
  </defs>
  <path fill="url(#tc-logo-grad)" d="${shape}"/>
  <path d="${ring}" fill="none" stroke="#FFFFFF" stroke-width="9.8" stroke-linecap="butt"/>
  <rect x="45.5" y="44.8" width="37" height="9.2" fill="#FFFFFF"/>
  <rect x="59.4" y="44.8" width="9.2" height="43.2" fill="#FFFFFF"/>
</svg>
`;
}

function logoMarkup() {
  return logoSvg().replace(/^<\?xml[^>]*>\n/, "");
}

function ogSvg() {
  const inner = logoMarkup()
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#140C42"/>
      <stop offset="55%" stop-color="#2A1C9A"/>
      <stop offset="100%" stop-color="#553EE8"/>
    </linearGradient>
    <linearGradient id="tc-logo-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1A0F5C"/>
      <stop offset="46%" stop-color="#3224C2"/>
      <stop offset="100%" stop-color="#573FED"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <g transform="translate(86 151) scale(2.56)">${inner}</g>
  <text x="470" y="268" fill="#FFFFFF" font-size="68" font-family="WenQuanYi Micro Hei, sans-serif">Token Counter</text>
  <text x="472" y="338" fill="#E4DCFF" font-size="36" font-family="WenQuanYi Micro Hei, sans-serif">AI Token 实时计算器</text>
  <text x="472" y="402" fill="#D2C8FF" font-size="26" font-family="WenQuanYi Micro Hei, sans-serif">ChatGPT · Claude · Gemini</text>
  <text x="472" y="454" fill="#FFFFFF" font-size="22" font-family="WenQuanYi Micro Hei, sans-serif">100% 本地计算，零数据上传</text>
</svg>
`;
}

function writeText(file, contents) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

const svg = logoSvg();
writeText(path.join(root, "brand/logo.svg"), svg);
writeText(path.join(root, "web/public/favicon.svg"), svg);
writeText(path.join(root, "extension/src/logo.svg"), svg);

const { Resvg } = await import("@resvg/resvg-js");
const fontFile = "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc";

function render(markup, width) {
  const resvg = new Resvg(markup, {
    fitTo: { mode: "width", value: width },
    background: "rgba(0,0,0,0)",
    font: { fontFiles: [fontFile], loadSystemFonts: true, defaultFontFamily: "WenQuanYi Micro Hei" },
  });
  return resvg.render().asPng();
}

for (const size of [16, 32, 48, 128]) {
  writeText(path.join(root, `extension/public/icons/icon${size}.png`), render(svg, size));
}
writeText(path.join(root, "web/public/favicon.png"), render(svg, 48));
writeText(path.join(root, "web/public/apple-touch-icon.png"), render(svg, 180));
writeText(path.join(root, "web/public/og.png"), render(ogSvg(), 1200));

const icon16 = readFileSync(path.join(root, "extension/public/icons/icon16.png"));
if (icon16.length < 100) throw new Error("icon render failed");
console.log("brand assets written");
