export interface SeoFaqItem {
  q: string;
  a: string;
}

export interface SeoModelRow {
  name: string;
  provider: string;
  tokenizer: string;
  contextWindow: string;
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
  noteEn: string;
  noteZh: string;
}

export interface SeoPageCopy {
  badge: string;
  h1: string;
  lede: string;
  samplePrompt: string;
  highlightsTitle: string;
  highlights: { title: string; body: string }[];
  tableTitle: string;
  tableSub: string;
  faqTitle: string;
  faqs: SeoFaqItem[];
  ctaTitle: string;
  ctaBody: string;
}

export interface SeoPageConfig {
  slug: string;
  path: string;
  canonical: string;
  shortLabelEn: string;
  shortLabelZh: string;
  providerFilter: "openai" | "anthropic" | "deepseek" | "all";
  seo: {
    title: string;
    description: string;
    keywords: string;
    ogTitle: string;
    ogDescription: string;
    twitterTitle: string;
    twitterDescription: string;
  };
  models: SeoModelRow[];
  en: SeoPageCopy;
  zh: SeoPageCopy;
}

const SITE = "https://tokencounter.chuzoly.com";

export const SEO_PAGES: readonly SeoPageConfig[] = [
  {
    slug: "chatgpt-token-counter",
    path: "/chatgpt-token-counter",
    canonical: `${SITE}/chatgpt-token-counter`,
    shortLabelEn: "ChatGPT Token Counter",
    shortLabelZh: "ChatGPT Token 计算器",
    providerFilter: "openai",
    seo: {
      title: "ChatGPT Token Counter & OpenAI Cost Calculator (GPT-5, GPT-4.1, GPT-4o, o3) | Token Counter",
      description:
        "Free online ChatGPT token counter using exact o200k_base tokenization. Calculate tokens and API input/output cost for GPT-5, GPT-4.1, GPT-4o, o3, and o4-mini locally in your browser.",
      keywords:
        "ChatGPT token counter, OpenAI token calculator, GPT-5 token counter, GPT-4o token counter, GPT-4.1 cost calculator, o200k_base tokenizer, o3 token cost",
      ogTitle: "ChatGPT Token Counter & OpenAI API Cost Calculator",
      ogDescription:
        "Count exact OpenAI o200k_base tokens and estimate GPT-5, GPT-4.1, GPT-4o, o3, and o4-mini API costs locally — plus one-click prompt trimming.",
      twitterTitle: "ChatGPT Token Counter (GPT-5, GPT-4.1, GPT-4o, o3)",
      twitterDescription:
        "Exact o200k_base token counting and OpenAI API cost calculator. 100% local in your browser.",
    },
    models: [
      {
        name: "GPT-5",
        provider: "OpenAI",
        tokenizer: "o200k_base",
        contextWindow: "400K",
        inputPerMillionUsd: 1.25,
        outputPerMillionUsd: 10.0,
        noteEn: "Flagship reasoning & coding model",
        noteZh: "旗舰推理与编程模型",
      },
      {
        name: "GPT-4.1",
        provider: "OpenAI",
        tokenizer: "o200k_base",
        contextWindow: "1M",
        inputPerMillionUsd: 2.0,
        outputPerMillionUsd: 8.0,
        noteEn: "1M long-context instruction following",
        noteZh: "1M 超长上下文与精准指令遵循",
      },
      {
        name: "GPT-4o",
        provider: "OpenAI",
        tokenizer: "o200k_base",
        contextWindow: "128K",
        inputPerMillionUsd: 2.5,
        outputPerMillionUsd: 10.0,
        noteEn: "Fast multimodal general-purpose model",
        noteZh: "高速多模态通用模型",
      },
      {
        name: "o3",
        provider: "OpenAI",
        tokenizer: "o200k_base",
        contextWindow: "200K",
        inputPerMillionUsd: 2.0,
        outputPerMillionUsd: 8.0,
        noteEn: "Deep multi-step reasoning model",
        noteZh: "深度多步推理模型",
      },
      {
        name: "o4-mini",
        provider: "OpenAI",
        tokenizer: "o200k_base",
        contextWindow: "200K",
        inputPerMillionUsd: 1.1,
        outputPerMillionUsd: 4.4,
        noteEn: "High-efficiency STEM & coding reasoning",
        noteZh: "高性价比 STEM 与代码推理模型",
      },
    ],
    en: {
      badge: "OpenAI · o200k_base Exact",
      h1: "ChatGPT Token Counter & OpenAI Cost Calculator",
      lede:
        "Measure exact OpenAI o200k_base tokens and estimate input/output costs for GPT-5, GPT-4.1, GPT-4o, o3, and o4-mini — 100% locally in your browser.",
      samplePrompt:
        "Hi ChatGPT, could you please help me carefully review this TypeScript API handler and basically suggest 3 concrete ways to reduce latency, cut unnecessary allocations, and keep error handling clean? Thank you so much!",
      highlightsTitle: "How ChatGPT tokenization works",
      highlights: [
        {
          title: "o200k_base vs cl100k_base",
          body: "Modern OpenAI models (GPT-5, GPT-4.1, GPT-4o, o3, o4-mini) use the 200k-vocabulary o200k_base tokenizer, which uses ~15–25% fewer tokens on non-English text and code than legacy cl100k_base.",
        },
        {
          title: "Exact local BPE counting",
          body: "Token Counter runs the exact o200k_base BPE tokenizer inside your browser so your prompt never leaves your device.",
        },
        {
          title: "Trim filler before sending",
          body: "Polite phrasing, repeated constraints, and verbose framing inflate every turn in a multi-turn thread. Use ✨ Trim to shrink tokens immediately.",
        },
      ],
      tableTitle: "OpenAI Model Token & API Cost Comparison",
      tableSub: "Standard API pricing per 1M tokens. Live estimated cost updates as you type above.",
      faqTitle: "ChatGPT Token Counter FAQ",
      faqs: [
        {
          q: "How accurate is this ChatGPT token counter?",
          a: "It runs the exact o200k_base BPE tokenizer used by GPT-5, GPT-4.1, GPT-4o, o3, and o4-mini directly in your browser, giving exact prompt token counts without uploading any text.",
        },
        {
          q: "What is the difference between o200k_base and cl100k_base?",
          a: "o200k_base has roughly double the vocabulary size (~200,000 tokens vs ~100,000 in cl100k_base). That compresses CJK languages, JSON, and source code into fewer tokens per request.",
        },
        {
          q: "How many words is 1,000 tokens in ChatGPT?",
          a: "In English, 1,000 tokens is roughly 750 words. In Simplified Chinese, 1,000 tokens is typically around 600–700 Chinese characters under o200k_base.",
        },
        {
          q: "Can I see live token counts directly inside ChatGPT?",
          a: "Yes. Install the free Token Counter Chrome/Edge extension to display live tokens, estimated cost, context window usage, and one-click prompt trimming right beside ChatGPT's input box.",
        },
      ],
      ctaTitle: "See live OpenAI token counts right inside ChatGPT",
      ctaBody: "Install the free Chrome & Edge extension for real-time counting, context bar alerts, and 6 free AI Deep Trims every month.",
    },
    zh: {
      badge: "OpenAI · o200k_base 精确分词",
      h1: "ChatGPT Token 计算器与 OpenAI API 费用估算",
      lede:
        "基于 OpenAI 官方同款 o200k_base 分词器，在浏览器本地精确计算 GPT-5、GPT-4.1、GPT-4o、o3 与 o4-mini 的 Token 数量及输入输出费用。",
      samplePrompt:
        "你好 ChatGPT，麻烦帮我仔细检查一下这段 TypeScript 接口代码，基本上我希望你能给出 3 个具体可落地的优化方案，用来降低延迟、减少不必要的内存分配，同时保持错误处理清晰可读，非常感谢！",
      highlightsTitle: "ChatGPT 分词与省钱要点",
      highlights: [
        {
          title: "o200k_base 与 cl100k_base 的区别",
          body: "GPT-5、GPT-4.1、GPT-4o、o3 等新一代模型采用 20 万词表的 o200k_base，相比旧版 cl100k_base 在中文、JSON 和代码场景可节省约 15%–25% Token。",
        },
        {
          title: "100% 本地精确计算",
          body: "分词计算完全在当前浏览器内完成，不上传你的任何提示词或代码片段。",
        },
        {
          title: "多轮对话更要精简提示词",
          body: "每次追问都会携带历史上下文。用一键 ✨ 精简去掉寒暄和重复修饰，能显著降低整段对话的总费用。",
        },
      ],
      tableTitle: "OpenAI 主流模型单价与实时费用对照",
      tableSub: "展示每百万 Token 标准单价，并根据上方输入框内容实时计算本次请求预估费用。",
      faqTitle: "ChatGPT Token 计算器常见问题",
      faqs: [
        {
          q: "这个 ChatGPT Token 计算器的结果准确吗？",
          a: "准确。工具在浏览器本地运行 OpenAI GPT-5 / GPT-4.1 / GPT-4o / o3 同款 o200k_base BPE 分词器，且不会上传任何文本。",
        },
        {
          q: "o200k_base 和 cl100k_base 有什么区别？",
          a: "o200k_base 词表规模约 20 万，是旧版 cl100k_base 的两倍，处理中文、多语言和代码时单个 Token 覆盖更多字符，整体更省 Token。",
        },
        {
          q: "ChatGPT 中 1,000 个 Token 大约等于多少字？",
          a: "英文约 750 个单词；在 o200k_base 下，简体中文通常约为 600–700 个汉字。",
        },
        {
          q: "如何在 ChatGPT 网页输入框旁实时看到 Token 数？",
          a: "安装免费的 Token Counter Chrome / Edge 插件，即可在 ChatGPT 输入框旁实时查看 Token 数、费用、上下文占用进度条并一键精简提示词。",
        },
      ],
      ctaTitle: "在 ChatGPT 输入框旁实时显示 Token 与费用",
      ctaBody: "安装免费浏览器插件，支持 7 大 AI 网站实时计数、阈值预警，以及每月 6 次免费云端 AI 深度精简。",
    },
  },
  {
    slug: "claude-token-counter",
    path: "/claude-token-counter",
    canonical: `${SITE}/claude-token-counter`,
    shortLabelEn: "Claude Token Counter",
    shortLabelZh: "Claude Token 计算器",
    providerFilter: "anthropic",
    seo: {
      title: "Claude Token Counter & Anthropic Cost Calculator (Opus, Sonnet, Haiku) | Token Counter",
      description:
        "Calculate Claude tokens, context window usage, and Anthropic API costs for Claude Opus, Sonnet, and Haiku. Includes prompt caching tips and one-click prompt trimming.",
      keywords:
        "Claude token counter, Anthropic token calculator, Claude Sonnet cost calculator, Claude Opus token cost, Claude Haiku pricing, Claude context window",
      ogTitle: "Claude Token Counter & Anthropic API Cost Calculator",
      ogDescription:
        "Estimate Claude Opus, Sonnet, and Haiku tokens, context window usage, and API costs locally — plus prompt caching tips and one-click trimming.",
      twitterTitle: "Claude Token Counter (Opus, Sonnet, Haiku)",
      twitterDescription:
        "Estimate Claude token counts, context window usage, and Anthropic API costs locally in your browser.",
    },
    models: [
      {
        name: "Claude Opus",
        provider: "Anthropic",
        tokenizer: "Claude estimate",
        contextWindow: "200K",
        inputPerMillionUsd: 15.0,
        outputPerMillionUsd: 75.0,
        noteEn: "Maximum reasoning depth & complex writing",
        noteZh: "顶级深度推理与复杂写作",
      },
      {
        name: "Claude Sonnet",
        provider: "Anthropic",
        tokenizer: "Claude estimate",
        contextWindow: "200K / 1M",
        inputPerMillionUsd: 3.0,
        outputPerMillionUsd: 15.0,
        noteEn: "Best balance of coding speed & intelligence",
        noteZh: "编程速度与智能平衡首选",
      },
      {
        name: "Claude Haiku",
        provider: "Anthropic",
        tokenizer: "Claude estimate",
        contextWindow: "200K",
        inputPerMillionUsd: 0.8,
        outputPerMillionUsd: 4.0,
        noteEn: "Ultra-fast, low-cost routing & extraction",
        noteZh: "极速低价分类与抽取模型",
      },
    ],
    en: {
      badge: "Anthropic · Opus / Sonnet / Haiku",
      h1: "Claude Token Counter & Anthropic Cost Calculator",
      lede:
        "Estimate tokens, context window percentage, and Anthropic API costs across Claude Opus, Sonnet, and Haiku — with practical prompt caching tips.",
      samplePrompt:
        "Analyze the attached architecture RFC and list any race conditions, missing retry bounds, or schema migration hazards. Format your response as a concise prioritized checklist with severity tags.",
      highlightsTitle: "Claude context window & prompt caching tips",
      highlights: [
        {
          title: "Prompt caching saves up to 90%",
          body: "Keep static system prompts, docs, and few-shot examples at the top of your messages. Cache reads on Anthropic API cost up to 90% less than uncached input tokens.",
        },
        {
          title: "Watch the 200K long-context tier",
          body: "When requests exceed 200K input tokens on extended-context models, per-token pricing can step up. Monitoring context usage prevents surprise bills.",
        },
        {
          title: "Route simple tasks to Haiku",
          body: "Use Claude Haiku ($0.80/1M input) for triage, JSON extraction, and summarization, and reserve Sonnet/Opus for deep architecture and code generation.",
        },
      ],
      tableTitle: "Anthropic Claude Model Pricing & Live Cost",
      tableSub: "Compare Claude Opus, Sonnet, and Haiku costs side-by-side based on your prompt above.",
      faqTitle: "Claude Token Counter FAQ",
      faqs: [
        {
          q: "How are Claude tokens estimated locally?",
          a: "Anthropic does not ship a public offline BPE file, so Token Counter uses a calibrated Claude token estimator locally in your browser (typically within a few percent of Anthropic's count_tokens API).",
        },
        {
          q: "How does Claude prompt caching reduce token costs?",
          a: "When you place reusable instructions or documents at the start of a request with cache breakpoints, repeated cache hits are billed at roughly 10% of standard input token rates.",
        },
        {
          q: "Why does Claude Opus cost more than Sonnet and Haiku?",
          a: "Opus is Anthropic's largest flagship model for complex reasoning, priced at $15/$75 per 1M input/output tokens versus $3/$15 for Sonnet and $0.80/$4 for Haiku.",
        },
        {
          q: "Does the browser extension work on claude.ai?",
          a: "Yes! Token Counter shows a live floating token pill, context window progress bar, and one-click prompt trimmer right beside the claude.ai composer.",
        },
      ],
      ctaTitle: "Track Claude tokens & context bar live on claude.ai",
      ctaBody: "Install the free Token Counter extension to monitor conversation context percentage and trim verbose prompts before hitting limits.",
    },
    zh: {
      badge: "Anthropic · Opus / Sonnet / Haiku",
      h1: "Claude Token 计算器与 Anthropic 费用估算",
      lede:
        "实时估算 Claude Opus、Sonnet 与 Haiku 的 Token 数量、上下文窗口占用与 API 费用，附带 Prompt Caching 省钱技巧。",
      samplePrompt:
        "请审查以下系统架构方案，指出潜在的并发竞态、缺失的重试上限和数据库迁移风险，并按严重程度输出一份精炼的优先级清单。",
      highlightsTitle: "Claude 上下文窗口与 Prompt Caching 省钱技巧",
      highlights: [
        {
          title: "Prompt Caching 最高省 90% 输入费",
          body: "将固定的系统指令、文档和示例放在请求最前面，命中缓存读取时输入费用最高可降低 90%。",
        },
        {
          title: "留意 200K 上下文阶梯阈值",
          body: "长对话接近 200K Token 时不仅延迟增加，部分超长上下文档位单价也会上浮，建议及时新开对话或精简提示词。",
        },
        {
          title: "善用 Haiku + Sonnet 分层路由",
          body: "简单分类、抽取和摘要交给 Haiku，复杂编码与推理再调用 Sonnet 或 Opus，整体成本可降一半以上。",
        },
      ],
      tableTitle: "Claude 系列模型单价与实时费用对比",
      tableSub: "输入上方提示词即可实时对比 Opus、Sonnet、Haiku 的预估输入输出费用。",
      faqTitle: "Claude Token 计算器常见问题",
      faqs: [
        {
          q: "本地是如何估算 Claude Token 数的？",
          a: "Anthropic 未公开离线分词文件，Token Counter 在浏览器本地运行经过校准的 Claude 分词估算器，无需联网即可给出高参考价值的结果。",
        },
        {
          q: "Claude Prompt Caching 能省多少费用？",
          a: "把复用的背景文档与系统提示词固定在前缀并启用缓存后，后续命中缓存的输入 Token 单价约为原价的 10%。",
        },
        {
          q: "Opus、Sonnet、Haiku 怎么选最划算？",
          a: "日常写代码和主力对话优先选 Sonnet（$3/$15），高频轻量任务选 Haiku（$0.80/$4），极高难度推理再切 Opus（$15/$75）。",
        },
        {
          q: "插件支持在 claude.ai 网页版里直接使用吗？",
          a: "支持！安装插件后会在 claude.ai 输入框旁显示实时 Token、整段对话上下文进度条以及一键精简功能。",
        },
      ],
      ctaTitle: "在 claude.ai 实时监控 Token 与上下文进度",
      ctaBody: "安装免费浏览器插件，对话上下文超 80% 自动红黄点预警，支持一键精简与中译英省 Token。",
    },
  },
  {
    slug: "deepseek-token-counter",
    path: "/deepseek-token-counter",
    canonical: `${SITE}/deepseek-token-counter`,
    shortLabelEn: "DeepSeek Token Counter",
    shortLabelZh: "DeepSeek Token 计算器",
    providerFilter: "deepseek",
    seo: {
      title: "DeepSeek Token Counter & API Cost Calculator (DeepSeek V3, R1 Reasoner) | Token Counter",
      description:
        "Count DeepSeek V3 and DeepSeek R1 Reasoner tokens and estimate API costs. Compare Chinese vs English token efficiency and save up to 40% tokens with prompt trimming.",
      keywords:
        "DeepSeek token counter, DeepSeek V3 token calculator, DeepSeek R1 cost calculator, DeepSeek API pricing, Chinese vs English token efficiency",
      ogTitle: "DeepSeek Token Counter & V3 / R1 API Cost Calculator",
      ogDescription:
        "Estimate DeepSeek V3 and R1 Reasoner tokens and API costs, compare CJK vs English token efficiency, and trim prompts in one click.",
      twitterTitle: "DeepSeek Token Counter (DeepSeek V3 & R1)",
      twitterDescription:
        "DeepSeek V3 & R1 Reasoner token counter, CJK vs English efficiency comparison, and API cost calculator.",
    },
    models: [
      {
        name: "DeepSeek-V3 (deepseek-chat)",
        provider: "DeepSeek",
        tokenizer: "DeepSeek BPE est.",
        contextWindow: "128K",
        inputPerMillionUsd: 0.27,
        outputPerMillionUsd: 1.1,
        noteEn: "Cache miss standard rate ($0.07 cache hit)",
        noteZh: "缓存未命中标准价（命中仅 $0.07）",
      },
      {
        name: "DeepSeek-R1 (deepseek-reasoner)",
        provider: "DeepSeek",
        tokenizer: "DeepSeek BPE est.",
        contextWindow: "128K",
        inputPerMillionUsd: 0.55,
        outputPerMillionUsd: 2.19,
        noteEn: "Chain-of-thought reasoning (CoT billed as output)",
        noteZh: "深度推理模型（思维链计入输出 Token）",
      },
      {
        name: "GPT-5 (comparison)",
        provider: "OpenAI",
        tokenizer: "o200k_base",
        contextWindow: "400K",
        inputPerMillionUsd: 1.25,
        outputPerMillionUsd: 10.0,
        noteEn: "OpenAI flagship reference",
        noteZh: "OpenAI 旗舰对照",
      },
      {
        name: "Claude Sonnet (comparison)",
        provider: "Anthropic",
        tokenizer: "Claude est.",
        contextWindow: "200K",
        inputPerMillionUsd: 3.0,
        outputPerMillionUsd: 15.0,
        noteEn: "Anthropic coding reference",
        noteZh: "Anthropic 编程对照",
      },
    ],
    en: {
      badge: "DeepSeek · V3 & R1 Reasoner",
      h1: "DeepSeek Token Counter & V3 / R1 Cost Calculator",
      lede:
        "Count tokens and compare DeepSeek-V3 and DeepSeek-R1 API costs against OpenAI & Claude — plus see how CJK vs English prompts affect your token bill.",
      samplePrompt:
        "请帮我设计一个高并发的订单防超卖方案：使用 Redis Lua 脚本扣减库存，异步写入 MySQL，并说明如何处理 Redis 宕机后的库存对账与幂等补偿。",
      highlightsTitle: "DeepSeek token efficiency & R1 billing tips",
      highlights: [
        {
          title: "CJK vs English token efficiency",
          body: "DeepSeek's tokenizer is strongly optimized for Chinese (~0.6 tokens per Chinese character), whereas many Western models spend 1.5–2× more tokens on Chinese than concise English.",
        },
        {
          title: "R1 reasoning tokens count as output",
          body: "In DeepSeek-R1 (deepseek-reasoner), the internal Chain-of-Thought (<think>) tokens are billed at the output rate ($2.19/1M). Keep prompts crisp to avoid rambling reasoning.",
        },
        {
          title: "Context caching cuts input by ~74%",
          body: "DeepSeek automatically caches shared prompt prefixes, dropping V3 input cost from $0.27/1M down to $0.07/1M with zero code changes.",
        },
      ],
      tableTitle: "DeepSeek V3 / R1 vs Major LLMs Cost Table",
      tableSub: "Standard API prices per 1M tokens. Type above to see exact live cost differences.",
      faqTitle: "DeepSeek Token Counter FAQ",
      faqs: [
        {
          q: "How many tokens is 1 Chinese character in DeepSeek?",
          a: "According to DeepSeek's official documentation, 1 Chinese character averages ~0.6 tokens and 1 English word averages ~0.3–1.3 tokens depending on common vocabulary.",
        },
        {
          q: "Are DeepSeek-R1 thinking tokens billed?",
          a: "Yes. DeepSeek-R1 bills both the reasoning chain (reasoning_content) and final answer as output tokens. Clear, structured prompts reduce unnecessary thinking tokens.",
        },
        {
          q: "Does translating Chinese prompts to English save tokens?",
          a: "On OpenAI, Claude, and Gemini, concise English prompts typically save 35–50% tokens compared to verbose Chinese. Token Counter's AI Deep Trim includes a one-click 'To English (-40%)' mode.",
        },
        {
          q: "Does the Chrome extension work on chat.deepseek.com?",
          a: "Yes! Token Counter natively supports chat.deepseek.com with live token counting, context window monitoring, and one-click prompt trimming.",
        },
      ],
      ctaTitle: "Count tokens live on chat.deepseek.com",
      ctaBody: "Install the free Token Counter Chrome/Edge extension — works on DeepSeek, ChatGPT, Claude, Gemini, Grok, Perplexity, and Poe.",
    },
    zh: {
      badge: "DeepSeek · V3 与 R1 推理模型",
      h1: "DeepSeek Token 计算器与 V3 / R1 费用对比",
      lede:
        "实时估算 DeepSeek-V3 与 DeepSeek-R1（deepseek-reasoner）的 Token 数量与 API 成本，对比中英文分词效率及各大主流模型差价。",
      samplePrompt:
        "请帮我设计一个高并发的订单防超卖方案：使用 Redis Lua 脚本扣减库存，异步写入 MySQL，并说明如何处理 Redis 宕机后的库存对账与幂等补偿。",
      highlightsTitle: "DeepSeek 分词效率与 R1 计费要点",
      highlights: [
        {
          title: "中英文 Token 效率对比",
          body: "DeepSeek 对中文词表做了深度优化（约 0.6 Token/汉字）；而在 GPT / Claude 等欧美模型上，中文通常比同等英文多耗 1.5–2 倍 Token，使用「转英文省 Token」模式可立省 35%–50%。",
        },
        {
          title: "R1 思维链计入输出 Token",
          body: "调用 DeepSeek-R1 时，思考过程（reasoning_content）与最终回答都按输出单价计费。把约束写清晰能有效减少冗余推理。",
        },
        {
          title: "自动上下文缓存省 74% 输入费",
          body: "DeepSeek API 默认开启前缀缓存，重复系统提示词命中缓存后输入单价从 $0.27/百万直降至 $0.07/百万。",
        },
      ],
      tableTitle: "DeepSeek V3 / R1 与主流大模型费用对照表",
      tableSub: "展示每百万 Token 标准单价，上方输入内容后实时计算各模型本次请求费用。",
      faqTitle: "DeepSeek Token 计算器常见问题",
      faqs: [
        {
          q: "DeepSeek 中 1 个汉字大约是多少 Token？",
          a: "按 DeepSeek 官方口径，1 个中文字符约 0.6 个 Token，1 个英文字符约 0.3 个 Token，中文压缩率在主流模型中表现非常优秀。",
        },
        {
          q: "DeepSeek-R1 的思考过程（思维链）会收费吗？",
          a: "会的，思维链与最终回复都会计入输出 Token。使用结构化提示词能显著缩短无效发散，降低输出开销。",
        },
        {
          q: "为什么在 GPT/Claude 上把中文转成英文能省 Token？",
          a: "欧美模型词表以英文为主，同等含义的精炼英文提示词往往比中文少 35%–50% Token。插件内置的「转英文省 Token」模式可一键完成转换。",
        },
        {
          q: "插件支持在 DeepSeek 网页版直接使用吗？",
          a: "支持！已原生适配 chat.deepseek.com，在输入框旁实时显示 Token 数、上下文占比并提供一键精简。",
        },
      ],
      ctaTitle: "在 chat.deepseek.com 输入框旁实时算 Token",
      ctaBody: "安装免费浏览器插件，一站式支持 DeepSeek、ChatGPT、Claude、Gemini、Grok、Perplexity 与 Poe。",
    },
  },
  {
    slug: "llm-cost-calculator",
    path: "/llm-cost-calculator",
    canonical: `${SITE}/llm-cost-calculator`,
    shortLabelEn: "LLM Cost Calculator",
    shortLabelZh: "大模型费用计算器",
    providerFilter: "all",
    seo: {
      title: "LLM Cost Calculator — Compare OpenAI, Claude, Gemini, DeepSeek & Grok API Pricing | Token Counter",
      description:
        "Side-by-side LLM API cost calculator. Paste a prompt and compare real-time input & output token costs across OpenAI GPT-5/4o, Anthropic Claude, Google Gemini, DeepSeek, and xAI Grok.",
      keywords:
        "LLM cost calculator, AI API pricing calculator, compare OpenAI Claude Gemini DeepSeek Grok cost, token cost calculator, AI pricing comparison",
      ogTitle: "LLM API Cost Calculator — OpenAI, Claude, Gemini, DeepSeek & Grok",
      ogDescription:
        "Paste any prompt to compare live token counts and API costs across OpenAI, Anthropic, Google Gemini, DeepSeek, and xAI Grok in your local currency.",
      twitterTitle: "LLM Cost Calculator (OpenAI, Claude, Gemini, DeepSeek, Grok)",
      twitterDescription:
        "Compare real-time LLM API input and output costs side-by-side in 7 currencies. 100% local in your browser.",
    },
    models: [
      {
        name: "GPT-5",
        provider: "OpenAI",
        tokenizer: "o200k_base",
        contextWindow: "400K",
        inputPerMillionUsd: 1.25,
        outputPerMillionUsd: 10.0,
        noteEn: "OpenAI flagship reasoning & coding",
        noteZh: "OpenAI 旗舰推理与编程",
      },
      {
        name: "GPT-4o",
        provider: "OpenAI",
        tokenizer: "o200k_base",
        contextWindow: "128K",
        inputPerMillionUsd: 2.5,
        outputPerMillionUsd: 10.0,
        noteEn: "OpenAI multimodal generalist",
        noteZh: "OpenAI 多模态通用主力",
      },
      {
        name: "Claude Sonnet",
        provider: "Anthropic",
        tokenizer: "Claude est.",
        contextWindow: "200K",
        inputPerMillionUsd: 3.0,
        outputPerMillionUsd: 15.0,
        noteEn: "Anthropic top coding & agent model",
        noteZh: "Anthropic 编程与 Agent 主力",
      },
      {
        name: "Claude Haiku",
        provider: "Anthropic",
        tokenizer: "Claude est.",
        contextWindow: "200K",
        inputPerMillionUsd: 0.8,
        outputPerMillionUsd: 4.0,
        noteEn: "Fast, low-cost Anthropic model",
        noteZh: "高速低价轻量模型",
      },
      {
        name: "Gemini 2.5 Pro",
        provider: "Google",
        tokenizer: "Gemini est.",
        contextWindow: "1M",
        inputPerMillionUsd: 1.25,
        outputPerMillionUsd: 10.0,
        noteEn: "1M context multimodal reasoning",
        noteZh: "1M 长上下文多模态推理",
      },
      {
        name: "Gemini 2.5 Flash",
        provider: "Google",
        tokenizer: "Gemini est.",
        contextWindow: "1M",
        inputPerMillionUsd: 0.15,
        outputPerMillionUsd: 0.6,
        noteEn: "Ultra-low-cost high-throughput model",
        noteZh: "超高性价比高速模型",
      },
      {
        name: "DeepSeek-V3",
        provider: "DeepSeek",
        tokenizer: "DeepSeek est.",
        contextWindow: "128K",
        inputPerMillionUsd: 0.27,
        outputPerMillionUsd: 1.1,
        noteEn: "Budget-friendly open-weight powerhouse",
        noteZh: "极致性价比开源主力",
      },
      {
        name: "DeepSeek-R1",
        provider: "DeepSeek",
        tokenizer: "DeepSeek est.",
        contextWindow: "128K",
        inputPerMillionUsd: 0.55,
        outputPerMillionUsd: 2.19,
        noteEn: "Cost-effective deep reasoning",
        noteZh: "高性价比深度推理",
      },
      {
        name: "Grok 3",
        provider: "xAI",
        tokenizer: "BPE est.",
        contextWindow: "131K",
        inputPerMillionUsd: 3.0,
        outputPerMillionUsd: 15.0,
        noteEn: "xAI flagship reasoning & real-time knowledge",
        noteZh: "xAI 旗舰推理与实时知识",
      },
    ],
    en: {
      badge: "Multi-Provider · 5 Major Labs",
      h1: "LLM API Cost Calculator (OpenAI, Claude, Gemini, DeepSeek & Grok)",
      lede:
        "Paste your prompt, set expected output tokens, and compare real-time API costs side-by-side across OpenAI, Anthropic, Google Gemini, DeepSeek, and xAI Grok.",
      samplePrompt:
        "You are a senior product analyst. Summarize the 5 biggest retention risks in our onboarding funnel, rank them by revenue impact, and propose one A/B test per risk with clear success metrics.",
      highlightsTitle: "How to cut your monthly LLM API spend",
      highlights: [
        {
          title: "Match model tier to task difficulty",
          body: "Switching routine extraction or classification from a $3/1M flagship to Gemini Flash ($0.15/1M) or DeepSeek-V3 ($0.27/1M) cuts spend by 10–20×.",
        },
        {
          title: "Control output tokens first",
          body: "Output tokens typically cost 3–5× more than input tokens. Adding strict format/length constraints ('max 5 bullets, JSON only') immediately lowers bills.",
        },
        {
          title: "Trim prompts + translate CJK to English",
          body: "Removing redundant phrasing and translating verbose Chinese prompts into concise English routinely trims 35–50% off input token volume.",
        },
      ],
      tableTitle: "Side-by-Side LLM API Cost Comparison",
      tableSub: "Live cost calculated from your prompt + expected output tokens above, converted to your selected currency.",
      faqTitle: "LLM Cost Calculator FAQ",
      faqs: [
        {
          q: "How is LLM API cost calculated?",
          a: "Total request cost = (input tokens / 1,000,000 × input price) + (output tokens / 1,000,000 × output price). Output tokens are usually 3–5× more expensive than input tokens.",
        },
        {
          q: "Which LLM API is the cheapest per million tokens?",
          a: "Among major production models, Gemini 2.5 Flash ($0.15/$0.60) and DeepSeek-V3 ($0.27/$1.10) offer the lowest per-million-token pricing for high-volume workloads.",
        },
        {
          q: "Can I view costs in CNY, MYR, EUR, GBP, SGD, or JPY?",
          a: "Yes! Use the currency switcher in the top-right header to convert every model's unit price and live request cost into 7 currencies immediately.",
        },
        {
          q: "Is my prompt uploaded when I use this calculator?",
          a: "Never. Tokenization and cost math run 100% locally in your browser.",
        },
      ],
      ctaTitle: "Bring live multi-model cost comparison to every AI site",
      ctaBody: "Install the free Token Counter Chrome & Edge extension for live pills, spend stats, threshold alerts, and one-click prompt trimming.",
    },
    zh: {
      badge: "五大厂商 · 一键横向比价",
      h1: "大模型 API 费用计算器（OpenAI / Claude / Gemini / DeepSeek / Grok）",
      lede:
        "粘贴提示词并设置预期输出 Token，实时横向对比 OpenAI、Anthropic、Google Gemini、DeepSeek 与 xAI Grok 的请求费用，支持 7 种货币换算。",
      samplePrompt:
        "你是一位资深产品分析师。请总结我们新用户引导漏斗中最大的 5 个流失风险，按营收影响排序，并为每个风险提出 1 个带明确指标的 A/B 测试方案。",
      highlightsTitle: "降低大模型 API 月度开销的 3 个关键方法",
      highlights: [
        {
          title: "按任务难度分级路由模型",
          body: "把常规分类、摘要和格式抽取从旗舰模型切到 Gemini Flash（$0.15/百万）或 DeepSeek-V3（$0.27/百万），成本可直接降低 10–20 倍。",
        },
        {
          title: "优先约束输出长度",
          body: "绝大多数模型的输出单价是输入的 3–5 倍。在提示词里明确「仅输出 JSON / 不超过 5 条要点」往往最省钱。",
        },
        {
          title: "精简提示词 + 中译英省 Token",
          body: "删掉寒暄和重复约束，或在调用欧美模型时将中文提示词转为精炼英文，通常可减少 35%–50% 的输入 Token。",
        },
      ],
      tableTitle: "主流大模型 API 单价与实时费用横向对比",
      tableSub: "根据上方输入提示词与预期输出 Token 实时计算，随右上角货币切换自动换算。",
      faqTitle: "大模型费用计算器常见问题",
      faqs: [
        {
          q: "大模型 API 的费用是如何计算的？",
          a: "单次请求费用 =（输入 Token ÷ 100 万 × 输入单价）+（输出 Token ÷ 100 万 × 输出单价）。输出单价通常为输入单价的 3–5 倍。",
        },
        {
          q: "目前性价比最高的大模型 API 是哪几个？",
          a: "高并发轻量场景下，Gemini 2.5 Flash（$0.15/$0.60）与 DeepSeek-V3（$0.27/$1.10）综合性价比最突出。",
        },
        {
          q: "支持按人民币（CNY）或马币（MYR）查看费用吗？",
          a: "支持！点击右上角货币选择器即可一键切换 USD、CNY、MYR、EUR、GBP、SGD、JPY。",
        },
        {
          q: "在这里粘贴提示词算费用会上传数据吗？",
          a: "不会，所有分词和费用计算均在你的浏览器本地完成，不上传任何文本。",
        },
      ],
      ctaTitle: "把实时多模型比价装进你的浏览器",
      ctaBody: "安装免费 Token Counter 插件，支持 7 大 AI 网页实时计费、本地消费看板、阈值预警与一键精简。",
    },
  },
];

export const SEO_PAGE_BY_SLUG: Record<string, SeoPageConfig> = Object.fromEntries(
  SEO_PAGES.map((p) => [p.slug, p]),
);

export function findSeoPage(pathname: string): SeoPageConfig | null {
  const clean = pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
  return SEO_PAGE_BY_SLUG[clean] ?? null;
}

export function buildSeoJsonLd(page: SeoPageConfig): string {
  const appSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `Token Counter — ${page.shortLabelEn}`,
    applicationCategory: "BrowserApplication",
    operatingSystem: "Chrome, Microsoft Edge, Web",
    url: page.canonical,
    downloadUrl: "https://chromewebstore.google.com/detail/token-counter/blaehpebfhndgahfflholaefjkbhacbj",
    softwareVersion: "1.1.0",
    inLanguage: ["en", "zh-CN"],
    datePublished: "2026-12-18",
    description: page.seo.description,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: "Token Counter", url: `${SITE}/` },
  };
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.en.faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
  return JSON.stringify([appSchema, faqSchema], null, 2);
}
