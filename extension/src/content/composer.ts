import { matchSite, type SiteProfile } from "../sites";

const GENERIC = ["textarea", 'div[contenteditable="true"]', '[role="textbox"]'];

export function currentSite(): SiteProfile | null {
  return matchSite(location.hostname);
}

function queryDeep(selector: string, root: ParentNode = document): HTMLElement[] {
  const found: HTMLElement[] = [];
  const visit = (node: ParentNode) => {
    node.querySelectorAll(selector).forEach((element) => {
      if (element instanceof HTMLElement) found.push(element);
    });
    node.querySelectorAll("*").forEach((element) => {
      if (element instanceof HTMLElement && element.shadowRoot) visit(element.shadowRoot);
    });
  };
  visit(root);
  return found;
}

function isVisible(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  if (rect.width < 80 || rect.height < 18) return false;
  if (rect.bottom < 0 || rect.top > window.innerHeight) return false;
  const style = getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
  if (element.getAttribute("aria-hidden") === "true") return false;
  if (element.closest("[role='search'], nav, header")) return false;
  return true;
}

function score(element: HTMLElement): number {
  const rect = element.getBoundingClientRect();
  let value = rect.bottom + rect.width * 0.15;
  if (element instanceof HTMLTextAreaElement) value += 80;
  if (element.getAttribute("contenteditable") === "true") value += 90;
  if (element.id === "prompt-textarea") value += 240;
  if (element.classList.contains("ProseMirror") || element.classList.contains("ql-editor")) value += 140;
  if (element.closest("rich-textarea, form, fieldset")) value += 40;
  if (element.getAttribute("role") === "textbox") value += 30;
  if (rect.top < window.innerHeight * 0.25 && rect.height < 48) value -= 200;
  return value;
}

export function findComposer(site: SiteProfile): HTMLElement | null {
  const selectors = [...site.selectors, ...GENERIC];
  const seen = new Set<HTMLElement>();
  let best: HTMLElement | null = null;
  let bestScore = -Infinity;
  for (const selector of selectors) {
    for (const element of queryDeep(selector)) {
      if (seen.has(element) || element.closest("[data-token-counter-root]")) continue;
      seen.add(element);
      if (!isVisible(element)) continue;
      const next = score(element);
      if (next > bestScore) {
        best = element;
        bestScore = next;
      }
    }
  }
  return best;
}

export function readComposerText(element: HTMLElement): string {
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement) return element.value;
  return (element.innerText || element.textContent || "").replace(/\u00a0/g, " ");
}

function normalize(text: string): string {
  return text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function setNativeValue(element: HTMLTextAreaElement | HTMLInputElement, text: string): void {
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  setter?.call(element, text);
  element.dispatchEvent(
    new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: text }),
  );
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function setEditable(element: HTMLElement, text: string): void {
  element.focus();
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(element);
  selection?.removeAllRanges();
  selection?.addRange(range);
  let inserted = false;
  try {
    document.execCommand("delete");
    inserted = document.execCommand("insertText", false, text);
  } catch {
    inserted = false;
  }
  if (!inserted || normalize(readComposerText(element)) !== normalize(text)) {
    element.textContent = "";
    element.append(document.createTextNode(text));
    element.dispatchEvent(
      new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: text }),
    );
  }
  element.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

export function writeComposerText(element: HTMLElement, text: string): boolean {
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement) {
    setNativeValue(element, text);
  } else {
    setEditable(element, text);
  }
  return normalize(readComposerText(element)) === normalize(text);
}
