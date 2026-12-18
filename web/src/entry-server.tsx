import { renderToString } from "react-dom/server";
import { App } from "./App";
export { SEO_PAGES, buildSeoJsonLd } from "./seo-pages";

export function render(pathname = "/"): string {
  return renderToString(<App initialPath={pathname} />);
}
