import type { Provider } from "@token-counter/core/pricing";

export type SiteId = "chatgpt" | "claude" | "gemini" | "grok" | "deepseek" | "perplexity" | "poe";

export interface SiteProfile {
  id: SiteId;
  label: string;
  /**
   * Pricing provider for the site's own models.
   * Sites without a verified sheet provider keep this null and price a
   * user-selected OpenAI, Anthropic, or Google model.
   */
  provider: Provider | null;
  hosts: string[];
  selectors: string[];
  /** Selectors for visible conversation turn/message nodes (excluding composer). */
  messageSelectors: string[];
}

export const SITES: SiteProfile[] = [
  {
    id: "chatgpt",
    label: "ChatGPT",
    provider: "openai",
    hosts: ["chatgpt.com", "chat.openai.com"],
    selectors: [
      "#prompt-textarea",
      "textarea#prompt-textarea",
      'div#prompt-textarea[contenteditable="true"]',
      'form div.ProseMirror[contenteditable="true"]',
      'div.ProseMirror[contenteditable="true"]',
      'textarea[placeholder*="Message" i]',
      "form textarea",
    ],
    messageSelectors: [
      "[data-message-author-role]",
      'article[data-testid^="conversation-turn"]',
    ],
  },
  {
    id: "claude",
    label: "Claude",
    provider: "anthropic",
    hosts: ["claude.ai"],
    selectors: [
      'div[contenteditable="true"].ProseMirror',
      'fieldset div[contenteditable="true"]',
      'div[data-testid="chat-input"][contenteditable="true"]',
      'div[enterkeyhint="enter"][contenteditable="true"]',
      'div.ProseMirror[contenteditable="true"]',
      "form textarea",
      'div[contenteditable="true"]',
    ],
    messageSelectors: [
      '[data-testid="user-message"]',
      ".font-claude-message",
      '[class*="font-claude-response"]',
    ],
  },
  {
    id: "gemini",
    label: "Gemini",
    provider: "google",
    hosts: ["gemini.google.com"],
    selectors: [
      "rich-textarea .ql-editor",
      'div.ql-editor[contenteditable="true"]',
      'rich-textarea div[contenteditable="true"]',
      'div[contenteditable="true"][aria-label]',
      "textarea[aria-label]",
      "form textarea",
      'div[contenteditable="true"]',
    ],
    messageSelectors: [
      "user-query",
      "model-response",
      ".query-text",
      ".response-content",
    ],
  },
  {
    id: "grok",
    label: "Grok",
    provider: null,
    hosts: ["grok.com"],
    selectors: [
      'textarea[aria-label*="Grok" i]',
      'textarea[placeholder*="Grok" i]',
      'textarea[placeholder*="Ask" i]',
      'textarea[placeholder*="问" i]',
      'div[role="textbox"][contenteditable="true"]',
      'div[contenteditable="true"][data-placeholder]',
      'div.ProseMirror[contenteditable="true"]',
      "form textarea",
      "textarea",
      'div[contenteditable="true"]',
    ],
    messageSelectors: [
      '[class*="message-bubble"]',
      '[data-testid*="message"]',
      "article",
    ],
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    provider: null,
    hosts: ["chat.deepseek.com"],
    selectors: [
      "textarea#chat-input",
      'textarea[placeholder*="DeepSeek" i]',
      'textarea[placeholder*="Message" i]',
      'textarea[placeholder*="发送" i]',
      'div[role="textbox"][contenteditable="true"]',
      "form textarea",
      "textarea",
      'div[contenteditable="true"]',
    ],
    messageSelectors: [
      ".ds-markdown",
      '[class*="message-content"]',
      '[class*="chat-message"]',
    ],
  },
  {
    id: "perplexity",
    label: "Perplexity",
    provider: null,
    hosts: ["www.perplexity.ai", "perplexity.ai"],
    selectors: [
      'div#ask-input[contenteditable="true"]',
      'textarea[placeholder*="Ask" i]',
      'textarea[placeholder*="follow-up" i]',
      'div[role="textbox"][contenteditable="true"]',
      "form textarea",
      "textarea",
      'div[contenteditable="true"]',
    ],
    messageSelectors: [
      ".prose",
      '[data-testid*="answer"]',
      '[class*="Answer"]',
      "h1",
    ],
  },
  {
    id: "poe",
    label: "Poe",
    provider: null,
    hosts: ["poe.com"],
    selectors: [
      'textarea[class*="GrowingTextArea"]',
      'textarea[placeholder*="Talk" i]',
      'textarea[placeholder*="Ask" i]',
      'textarea[placeholder*="Message" i]',
      'div[role="textbox"][contenteditable="true"]',
      "form textarea",
      "textarea",
      'div[contenteditable="true"]',
    ],
    messageSelectors: [
      '[class*="Message_messageTextContainer"]',
      '[class*="Markdown_markdownContainer"]',
      '[class*="ChatMessage"]',
    ],
  },
];

export function matchSite(hostname: string): SiteProfile | null {
  const host = hostname.toLowerCase();
  return (
    SITES.find((site) => site.hosts.some((item) => host === item || host.endsWith(`.${item}`))) ?? null
  );
}
