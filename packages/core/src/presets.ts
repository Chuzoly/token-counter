export interface PromptPreset {
  id: string;
  label: string;
  text: string;
}

export const CODE_FENCE_SAMPLE = [
  "```txt",
  'price = "8/40"  # basically do not rewrite due to the fact that this is canonical',
  "```",
].join("\n");

export const VERBOSE_PROMPT = [
  "你好，请问你可以帮我一下吗？我想问一下就是说，基本上来说，我想让你帮我写一段 Token Counter 的发布说明。其实我觉得应该简洁一点。简单来说就是要突出三件事。",
  "",
  "Hi there, could you please help me with a short English subtitle. I was wondering if you could keep it under 40 words. In order to stay accurate, mention ChatGPT, Claude and Gemini. At this point in time we support Chrome and Edge only. Due to the fact that counting is local, say 100% on-device.",
  "",
  "另外，请保留数字 2026-12-18，不要改动价格 $8/$40。还有，代码块请原样保留。",
  "",
  CODE_FENCE_SAMPLE,
  "",
  "非常感谢你的帮助！Thank you so much in advance.",
].join("\n");

export const PROMPT_PRESETS: PromptPreset[] = [
  { id: "verbose", label: "啰嗦示例", text: VERBOSE_PROMPT },
  {
    id: "zh",
    label: "中文示例",
    text: "请把下面的产品说明改写成更短的发布文案，保留 2026-12-18 这个日期，并提到 ChatGPT、Claude、Gemini 三个平台。不要添加没有给出的价格。",
  },
  {
    id: "en",
    label: "English 示例",
    text: "Rewrite this product note in under 80 words. Keep every number unchanged. Mention ChatGPT, Claude, and Gemini. If a claim is not supported, flag it instead of polishing it.",
  },
  {
    id: "mix",
    label: "中英混合",
    text: "Compare input cost across GPT-6.3 Astra, Claude Fable 5.2, and Gemini 4 Carbon.\n请用中文给三行结论：最便宜、最均衡、旗舰。保留模型 ID，不要换算成人民币。",
  },
  {
    id: "code",
    label: "含代码",
    text: `解释这个函数在做什么，不要改代码。\n\n${CODE_FENCE_SAMPLE}`,
  },
];
