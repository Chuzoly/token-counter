# Token Counter

**Real-time AI token counter, multi-model cost estimator & prompt trimmer for Chrome and Edge.**

See exactly how many tokens your prompt uses — and what it would cost across 33 major models — right next to the input box, before you hit send.

🌐 **Live website & online sandbox:** https://tokencounter.chuzoly.com/

Try it without installing anything in the [online sandbox](https://tokencounter.chuzoly.com/#try), or use one of the model calculators:

- [ChatGPT Token Counter](https://tokencounter.chuzoly.com/chatgpt-token-counter)
- [Claude Token Counter](https://tokencounter.chuzoly.com/claude-token-counter)
- [DeepSeek Token Counter](https://tokencounter.chuzoly.com/deepseek-token-counter)
- [LLM Cost Calculator (multi-model)](https://tokencounter.chuzoly.com/llm-cost-calculator)

## Supported platforms

The in-page counter works on 7 AI websites:

| Platform | Site |
| --- | --- |
| ChatGPT | chatgpt.com, chat.openai.com |
| Claude | claude.ai |
| Gemini | gemini.google.com |
| Grok | grok.com |
| DeepSeek | chat.deepseek.com |
| Perplexity | perplexity.ai, www.perplexity.ai |
| Poe | poe.com |

**Universal right-click counter:** on *any* webpage, select text and choose **“Count tokens & cost (Token Counter)”** to open a small overlay with the token count, multi-model costs and a one-click Trim. It is injected on demand, so the extension does not need access to all sites.

## Features

- **Real-time, exact token counting** — counts update as you type, using real BPE tokenizers rather than rough character estimates.
- **Multi-model API cost comparison** — compare estimated input cost across **33 models**. Pricing is synced from the cloud (`/api/pricing`), so price updates and new models arrive without an extension update, with an offline fallback built in.
- **Conversation context progress bar** — shows how much of the model's context window the current conversation uses, with green / yellow / red levels.
- **Prompt trimming**
  - **Local Trim** — offline, rule-based cleanup that removes filler and redundancy.
  - **AI Deep Trim (keyless)** — server-side AI trimming with three modes: **Compact**, **To English** (Chinese prompts often use 1.5–2× the tokens of the same meaning in English), and **Structured** bullet points. Free accounts get 6 AI trims per month; Pro is unlimited.
- **Single-prompt threshold alerts** — set your own per-prompt token limit (default 4,000); the counter highlights when you go over.
- **Privacy-first local spend dashboard** — weekly/monthly estimated usage, tokens saved, and (for Pro) 30-day trends, per-model breakdown and CSV export. All statistics are computed and stored locally.
- **Languages & currencies** — English and Simplified Chinese UI; costs shown in USD or MYR, CNY, EUR, GBP, SGD and JPY reference rates.

## Privacy

- Token counting, cost estimates, local trimming and usage statistics run **100% locally in your browser**. Your prompts are not uploaded for counting.
- **AI Deep Trim** only sends text when you explicitly click it. The prompt text is processed to produce the trimmed result and is **never stored or logged**.
- Optional AI providers you configure yourself with your own API key are called directly from the browser.
- Details: [Privacy Policy](https://tokencounter.chuzoly.com/privacy)

## Repository layout

```
packages/core/    Tokenizer, pricing, cost, trimming, quota and usage logic (shared)
extension/        Chrome / Edge Manifest V3 extension (content scripts, popup, background)
web/              Product website, online sandbox and SEO calculator pages (Vite + React)
stats-worker/     Cloudflare Worker: stats, email verification, billing, AI trim, pricing API
scripts/          Brand/icon generation, extension packaging, static prerendering
brand/            Logo source (SVG)
```

## Development

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/Yong210084/token-counter.git
cd token-counter
npm install

npm test          # run the test suite (vitest)
npm run typecheck # TypeScript checks
npm run build     # generate icons, build the extension + ZIP, build and prerender the website
```

- The extension build is written to `extension/dist/` (the folder root contains `manifest.json`), and a packaged ZIP is placed in `web/public/downloads/`.
- PNG icons and social images are generated from `brand/logo.svg` by `npm run icons`, which also runs as part of `npm run build`.
- Preview the website locally with `npm run preview`.

### Load the extension locally

1. Run `npm run build`.
2. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select `extension/dist/`.

The Cloudflare Worker in `stats-worker/` is deployed separately and needs its own secrets (for example `RESEND_API_KEY` and Stripe keys) configured with `wrangler secret`; none are stored in this repository.

## License

[MIT](LICENSE) © 2026 Token Counter
