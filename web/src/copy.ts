import type { Language } from "@token-counter/core";

export interface Copy {
  documentTitle: string;
  skip: string;
  languageLabel: string;
  currencyLabel: string;
  synced: string;
  nav: { tryLive: string; features: string; calculator: string; install: string; feedback: string; pricing: string; preferences: string; download: string };
  hero: {
    kicker: string;
    titleLead: string;
    titleRest: string;
    lede: string;
    download: string;
    try: string;
    points: string[];
    stage: string;
    sample: string;
    chars: string;
    tokensExact: string;
    trim: string;
    savingsLead: string;
  };
  stats: { label: string; users: string; active: string; downloads: string; downloadsSub: string; loading: string };
  features: { title: string; body: string }[];
  presets: Record<string, string>;
  calc: {
    banner: string;
    bannerNote: string;
    kicker: string;
    title: string;
    prompt: string;
    paste: string;
    clear: string;
    trim: string;
    output: string;
    clipError: string;
    chars: string;
    openai: string;
    claude: string;
    gemini: string;
    bySimplified: string;
    byOriginal: string;
    result: string;
    follow: string;
    empty: string;
    copy: string;
    copied: string;
    apply: string;
    priceOriginal: string;
    priceSimplified: string;
    showAll: string;
    caption: string;
    model: string;
    tokens: string;
    inputCost: string;
    roundTrip: string;
    tier: string;
    unpublished: string;
  };
  install: { kicker: string; title: string; steps: { title: string; body: string }[]; store: string; zipFallback: string };
  pricing: {
    kicker: string;
    title: string;
    lede: string;
    all: string;
    searchPlaceholder: string;
    searchLabel: string;
    caption: string;
    headers: [string, string, string, string, string, string, string];
    official: string;
    showAllBtn: (count: number) => string;
    showLessBtn: string;
    footnote: string;
  };
  feedback: {
    kicker: string; title: string; lede: string;
    gateTitle: string; gateBody: string; gateButton: string;
    verifiedAs: string; categoryLabel: string;
    categories: { feature: string; bug: string; pricing: string; other: string };
    messageLabel: string; placeholder: string; submit: string; submitting: string;
    sent: string; tooShort: string; errRate: string; errGeneric: string; privacy: string;
  };
  prefs: { kicker: string; title: string; lede: string; syncNote: string; jpyNote: string; rateCaption: string; source: string };
  auth: {
    modalTitle: string;
    modalTitleVerify: string;
    modalSub: string;
    downloadGateSub: string;
    unlockedTitle: string;
    unlockedBody: string;
    unlockedBlockedBody: string;
    unlockedCta: string;
    unlockedZipBody: string;
    unlockedZipCta: string;
    emailLabel: string;
    emailPlaceholder: string;
    sendCode: string;
    sending: string;
    codeLabel: string;
    codeSent: string;
    verifyDownload: string;
    verifyOnly: string;
    verifying: string;
    changeEmail: string;
    resend: string;
    privacy: string;
    close: string;
    savedLabel: string;
    sendPreview: string;
    sendingPreview: string;
    previewSent: string;
    signOut: string;
    errInvalidEmail: string;
    errInvalidCode: string;
    errExpired: string;
    errRateLimit: string;
    errGeneric: string;
  };
  plans: {
    kicker: string;
    title: string;
    lede: string;
    monthly: string;
    yearly: string;
    saveBadge: string;
    perMonth: string;
    perYear: string;
    equivPrefix: string;
    usdBillingNote: (usdAmount: string, intervalLabel: string) => string;
    freeName: string;
    freeTag: string;
    freeCta: string;
    freeCurrent: string;
    freeFeatures: string[];
    proName: string;
    proBadge: string;
    proTag: string;
    proCta: string;
    proCtaBusy: string;
    proActiveBadge: string;
    proRenews: (dateStr: string) => string;
    manageBilling: string;
    manageBillingBusy: string;
    proFeatures: string[];
    quotaNote: (remaining: number, limit: number) => string;
    checkoutSuccessTitle: string;
    checkoutSuccessBody: string;
    checkoutCanceledTitle: string;
    checkoutCanceledBody: string;
    verifyGateTitle: string;
    verifyGateSub: string;
    errCheckout: string;
    errPortal: string;
  };
  sandbox: {
    kicker: string;
    title: string;
    sub: string;
    sampleEn: string;
    sampleZh: string;
    sampleEnText: string;
    sampleZhText: string;
    trimBtn: string;
    undoBtn: string;
    resetBtn: string;
    charsLabel: string;
    tokensLabel: string;
    deltaLabel: (before: number, after: number, pct: number, savedMoney: string) => string;
    noChange: string;
  };
  savingsCard: {
    kicker: string;
    title: string;
    sub: string;
    sampleBadge: string;
    verifiedBadge: string;
    cardTitle: string;
    tokensLabel: string;
    moneyLabel: string;
    trimsLabel: string;
    downloadPng: string;
    shareX: string;
    verifyCta: string;
    tweet: (tokens: string, money: string, trims: string) => string;
  };
  footer: { line: string; privacy: string };
}

const en: Copy = {
  documentTitle: "Token Counter | ChatGPT, Claude, Gemini & Grok Token and Cost Calculator",
  skip: "Skip to the calculator",
  languageLabel: "Language",
  currencyLabel: "Currency",
  synced: "Synced with Extension ✓",
  nav: {
    tryLive: "Try Live",
    features: "Features",
    calculator: "Calculator",
    install: "Install",
    feedback: "Feedback",
    pricing: "Pricing",
    preferences: "Preferences",
    download: "Add to Chrome",
  },
  hero: {
    kicker: "Chrome extension · All websites + 7 AI sites · Prices verified",
    titleLead: "Tokens and cost,",
    titleRest: "right beside your prompt.",
    lede: "A floating token & cost counter that appears automatically as you type on any website — plus full context bar, model comparison, and one-click prompt trim on 7 AI sites.",
    download: "Add to Chrome — Free",
    try: "Try Web Calculator",
    points: [
      "Works on all websites + 7 dedicated AI sites",
      "100% local counting · zero login required",
      "Auto-skips password, payment & OTP fields",
    ],
    stage: "Extension preview",
    sample: "Shorten this release note and keep the date 2026-12-18.",
    chars: "chars",
    tokensExact: "tokens exact",
    trim: "Trim",
    savingsLead: "A wordy sample can ",
  },
  features: [
    { title: "Live readout", body: "Characters, tokens, and input cost sit above the composer. OpenAI uses o200k_base and is marked exact." },
    { title: "Four sites", body: "The same pill attaches to ChatGPT, Claude, Gemini, and Grok on the web." },
    { title: "One-click trim", body: "It drops filler and repeats, keeps numbers, constraints, and code blocks, and shows the cost you save." },
    { title: "Compare prices", body: "Grok does not invent an xAI price. Compare verified models from the other three, or set your own rate." },
  ],
  stats: {
    label: "Live usage, counted in real time",
    users: "Users",
    active: "active now",
    downloads: "Downloads",
    downloadsSub: "total downloads",
    loading: "loading live count",
  },
  presets: {
    verbose: "Wordy sample",
    zh: "Chinese sample",
    en: "English sample",
    mix: "Mixed sample",
    code: "Code sample",
  },
  calc: {
    banner: "Use it on mobile and desktop apps too: paste a prompt → see tokens and cost live → trim in one click → copy it back and send.",
    bannerNote: "For places that cannot install a browser extension, such as Grok Bot, Claude Desktop, ChatGPT Desktop, and Cursor.",
    kicker: "Web calculator · the same core as the extension",
    title: "Count tokens, and shorten the prompt.",
    prompt: "Prompt",
    paste: "Paste",
    clear: "Clear",
    trim: "✨ Trim",
    output: "Expected output",
    clipError: "This browser did not allow reading the clipboard. Long-press paste in the box instead.",
    chars: "Characters",
    openai: "OpenAI · exact",
    claude: "Claude · estimate",
    gemini: "Gemini · estimate",
    bySimplified: " · cost table uses the trimmed prompt",
    byOriginal: " · cost table uses the original",
    result: "Trimmed prompt",
    follow: "Reference model",
    empty: "(Nothing wordy to remove.)",
    copy: "Copy back",
    copied: "Copied",
    apply: "Put it back in the box",
    priceOriginal: "Price the original",
    priceSimplified: "Price the trimmed prompt",
    showAll: "Show every model",
    caption: "Cost comparison · verified",
    model: "Model",
    tokens: "Tokens",
    inputCost: "Input cost",
    roundTrip: "Round trip",
    tier: "Tier",
    unpublished: "long-context price unpublished",
  },
  install: {
    kicker: "About 10 seconds",
    title: "Add Token Counter to Chrome in one click.",
    steps: [
      { title: "Click “Add to Chrome”", body: "Any install button on this page opens the official Token Counter listing on the Chrome Web Store. Click “Add to Chrome”." },
      { title: "Confirm the prompt", body: "Chrome asks you to confirm. Click “Add extension”. No ZIP file and no Developer mode needed." },
      { title: "Start typing on any website", body: "No login needed. Type in any webpage input to see live tokens & cost, or open ChatGPT, Claude, Gemini, Grok, DeepSeek, Perplexity, or Poe for the full AI HUD. Toggle anytime via popup or Alt+Shift+T." },
    ],
    store: "Installed from the Chrome Web Store, so updates arrive automatically. Using Edge or prefer a manual install?",
    zipFallback: "Download the ZIP (for developers)",
  },
  pricing: {
    kicker: "Verified",
    title: "Built-in prices come only from official docs.",
    lede: "Standard tier, per million tokens. Above a threshold the whole request switches to the higher tier. xAI / Grok API prices are not on this verified sheet. Amounts in other currencies use the reference rates in Preferences.",
    all: "All",
    searchPlaceholder: "Search model or API ID",
    searchLabel: "Search models",
    caption: "Verified prices",
    headers: ["Model", "API ID", "Input", "Output", "Context", "Notes", "Source"],
    official: "Official docs",
    showAllBtn: (count) => `Show all ${count} models`,
    showLessBtn: "Show popular models",
    footnote: "Standard short-context API pricing per 1M tokens. Prompts exceeding a model's context threshold switch to its long-context tier.",
  },
  feedback: {
    kicker: "Feedback",
    title: "Help us make Token Counter better.",
    lede: "Report a bug, request a feature, or tell us about pricing. Sign in is only asked once, when you submit.",
    gateTitle: "Verify your email to submit feedback",
    gateBody: "A quick 6-digit code confirms it is you. No download required.",
    gateButton: "Verify email",
    verifiedAs: "Verified as",
    categoryLabel: "Category",
    categories: { feature: "Feature", bug: "Bug", pricing: "Pricing", other: "Other" },
    messageLabel: "Your feedback",
    placeholder: "Tell us what happened or what you would like to see…",
    submit: "Submit feedback",
    submitting: "Sending…",
    sent: "Thanks! Your feedback was received ✓",
    tooShort: "Please write at least 3 characters.",
    errRate: "You are sending feedback too quickly. Please wait a moment.",
    errGeneric: "Something went wrong. Please try again.",
    privacy: "We store your email with your feedback so we can follow up. Never paste prompts you want to keep private.",
  },
  prefs: {
    kicker: "Saved in this browser",
    title: "Language and currency.",
    lede: "English and USD are the defaults. Simplified Chinese is available here. Costs in the verified sheet are USD; other currencies are reference conversions for display.",
    syncNote: "When the Token Counter extension is installed, this page sends your choice to it. The pill, comparison, trimmer, and popup then use the same language and currency.",
    jpyNote: "JPY amounts are prefixed JP¥ so they stay distinct from CNY ¥.",
    rateCaption: "Reference exchange rates",
    source: "Frankfurter reference rates (display only, not a live quote and not the billed currency).",
  },
  auth: {
    modalTitle: "Sign in with your email to download",
    modalTitleVerify: "Verify your email",
    modalSub: "Get a 6-digit code to activate Token Counter and receive a monthly report of the tokens and money you saved.",
    downloadGateSub: "Sign in or create a free account with your email to unlock the Chrome Web Store download. We will email you a 6-digit code.",
    unlockedTitle: "Download unlocked ✓",
    unlockedBody: "You're signed in. The Chrome Web Store should have opened in a new tab. If it didn't, use the button below.",
    unlockedBlockedBody: "You're signed in, but your browser blocked the new tab. Click the button below to open the Chrome Web Store.",
    unlockedCta: "Open Chrome Web Store",
    unlockedZipBody: "You're signed in. Your ZIP download should have started. If it didn't, use the button below.",
    unlockedZipCta: "Download the ZIP (for developers)",
    emailLabel: "Email address",
    emailPlaceholder: "you@example.com",
    sendCode: "Send verification code",
    sending: "Sending…",
    codeLabel: "6-digit verification code",
    codeSent: "We sent a 6-digit code to",
    verifyDownload: "Verify & Download",
    verifyOnly: "Verify email",
    verifying: "Verifying…",
    changeEmail: "Change email",
    resend: "Resend code",
    privacy: "Your prompts never leave your browser. We only record aggregate tokens & cost saved.",
    close: "Close",
    savedLabel: "Total saved",
    sendPreview: "Send preview email",
    sendingPreview: "Sending…",
    previewSent: "Preview email sent ✓",
    signOut: "Sign out",
    errInvalidEmail: "Please enter a valid email address.",
    errInvalidCode: "Incorrect 6-digit code. Please try again.",
    errExpired: "This code has expired. Please request a new one.",
    errRateLimit: "Too many requests. Please wait a moment and try again.",
    errGeneric: "Something went wrong. Please try again.",
  },
  plans: {
    kicker: "Plans & Pricing",
    title: "Simple pricing. Free to count, Pro for unlimited trims.",
    lede: "Live token counting and model cost comparison are free forever. Upgrade to Pro when you want unlimited prompt trimming.",
    monthly: "Monthly",
    yearly: "Yearly",
    saveBadge: "Save 47%",
    perMonth: "/ mo",
    perYear: "/ yr",
    equivPrefix: "Equivalent to",
    usdBillingNote: (usdAmount, intervalLabel) => `Billed in USD by Stripe (${usdAmount}${intervalLabel}). Cancel anytime.`,
    freeName: "Free",
    freeTag: "Everything you need for daily token & cost visibility",
    freeCta: "Add to Chrome — Free",
    freeCurrent: "Current Plan",
    freeFeatures: [
      "All-websites floating token & cost counter — works immediately with zero login",
      "Full HUD + context bar on ChatGPT, Claude, Gemini, Grok, DeepSeek, Perplexity & Poe",
      "Side-by-side model price comparison & instant model switcher",
      "6 free AI trims / month (optional sign-in, resets on the 1st) · 100% local counting",
    ],
    proName: "Pro",
    proBadge: "Most Popular",
    proTag: "For power users who trim prompts every day",
    proCta: "Upgrade to Pro",
    proCtaBusy: "Opening Stripe…",
    proActiveBadge: "Active Pro",
    proRenews: (dateStr) => `Renews ${dateStr}`,
    manageBilling: "Manage Subscription",
    manageBillingBusy: "Opening Portal…",
    proFeatures: [
      "Everything in Free",
      "Unlimited AI trims (Compact, To English -40%, Structured — no API key needed)",
      "30-day usage trend, per-model spend breakdown, CSV export & monthly report",
      "Priority support & early access to new AI sites",
    ],
    quotaNote: (remaining, limit) => `Free quota this month: ${remaining} / ${limit} trims left`,
    checkoutSuccessTitle: "Welcome to Token Counter Pro!",
    checkoutSuccessBody: "Your Stripe payment succeeded. Your Pro status syncs automatically to your verified email and browser extension.",
    checkoutCanceledTitle: "Checkout canceled",
    checkoutCanceledBody: "No charge was made. You can upgrade anytime whenever you need unlimited prompt trims.",
    verifyGateTitle: "Verify your email before upgrading",
    verifyGateSub: "We link your Pro subscription to your email so it unlocks automatically in the browser extension.",
    errCheckout: "Could not start Stripe checkout. Please try again.",
    errPortal: "Could not open billing portal. Contact chuzoly.partners@gmail.com for help.",
  },
  sandbox: {
    kicker: "Interactive sandbox · zero install",
    title: "Try live token counting & one-click Trim right here.",
    sub: "Paste any prompt or switch samples below. Costs update live in your selected currency.",
    sampleEn: "English Sample",
    sampleZh: "简体中文示例",
    sampleEnText: "Hello! Could you please kindly help me write a really detailed, comprehensive, and clear summary of our Q4 product roadmap? Basically, I would really appreciate it if you could make sure to include the key milestones, estimated launch dates, top 3 engineering risks, and concrete action items for each team. Please keep the output in clean bullet points under 250 words. Thank you so much in advance!",
    sampleZhText: "你好呀！麻烦你能不能帮我非常详细、清楚地总结一下我们第四季度的产品路线图？基本上我希望你能确保把核心里程碑、预计上线时间、排名前三的研发风险，以及每个团队具体的待办事项都写进去。请用简洁的项目符号输出，字数控制在 300 字以内，非常感谢你的帮助！",
    trimBtn: "✨ Trim Prompt",
    undoBtn: "Undo",
    resetBtn: "Reset Sample",
    charsLabel: "Characters",
    tokensLabel: "Tokens (OpenAI)",
    deltaLabel: (before, after, pct, savedMoney) => `Trimmed: ${before} → ${after} tokens (-${pct}%) · Est. saved ${savedMoney}`,
    noChange: "Already concise — no filler left to trim.",
  },
  savingsCard: {
    kicker: "Shareable monthly report",
    title: "Your Monthly Savings Card.",
    sub: "Download a crisp 1200×630 PNG report card or share your token savings on X.",
    sampleBadge: "Sample Preview",
    verifiedBadge: "Verified Monthly Savings",
    cardTitle: "Monthly AI Token Savings",
    tokensLabel: "Tokens Saved",
    moneyLabel: "Estimated Saved",
    trimsLabel: "Prompts Trimmed",
    downloadPng: "Download PNG",
    shareX: "Share on X",
    verifyCta: "Verify email to track your real savings",
    tweet: (tokens, money, trims) => `I saved ${tokens} tokens (${money}) across ${trims} trimmed prompts this month with Token Counter! Try it live: https://tokencounter.chuzoly.com`,
  },
  footer: {
    line: "Token Counter · https://tokencounter.chuzoly.com · prices verified",
    privacy: "The web calculator stays in this browser. Optional AI deep-simplify in the extension uses only your own API key.",
  },
};

const zh: Copy = {
  documentTitle: "Token Counter（AI Token 实时计算器）| ChatGPT Claude Gemini Grok 费用计算插件",
  skip: "跳到试算",
  languageLabel: "语言",
  currencyLabel: "货币",
  synced: "已与扩展同步 ✓",
  nav: {
    tryLive: "在线试用",
    features: "功能",
    calculator: "试算",
    install: "安装",
    feedback: "反馈",
    pricing: "价格",
    preferences: "偏好",
    download: "安装插件",
  },
  hero: {
    kicker: "Chrome 插件 · 全网页通用 + 7 大 AI 站 · 定价核实",
    titleLead: "输入框旁，",
    titleRest: "Token 和费用一目了然。",
    lede: "装好后在任意网页打字都会自动悬浮显示实时 Token 与预估费用，随时一键收起或开关；在 7 大 AI 网站更提供上下文进度条、多模型比价与一键精简。",
    download: "一键安装到 Chrome（免费）",
    try: "在线试算",
    points: ["全网页打字自动算 + 7 大 AI 网站增强", "100% 本地计算 · 装完免登录即用", "自动跳过密码 / 银行卡 / 验证码框"],
    stage: "插件示意",
    sample: "帮我把发布说明写短，并保留日期 2026-12-18。",
    chars: "字",
    tokensExact: "tokens 精确",
    trim: "精简",
    savingsLead: "啰嗦示例可",
  },
  features: [
    { title: "实时读数", body: "字符、Token、输入费用贴在输入框上方。OpenAI 用 o200k_base，标成精确。" },
    { title: "四站通用", body: "ChatGPT、Claude、Gemini、Grok 网页都能挂上同一颗胶囊。" },
    { title: "一键精简", body: "去掉寒暄和重复，保留数字、约束和代码块，并给出省下的费用。" },
    { title: "对照估价", body: "Grok 不编造 xAI 价格。用核实过的三家模型对照，或自己覆盖单价。" },
  ],
  stats: {
    label: "实时使用统计",
    users: "用户量",
    active: "当前在线",
    downloads: "下载量",
    downloadsSub: "累计下载",
    loading: "正在读取实时数据",
  },
  presets: { verbose: "啰嗦示例", zh: "中文示例", en: "英文示例", mix: "中英混合", code: "含代码" },
  calc: {
    banner: "手机端 / 独立桌面端也能用：粘贴提示词 → 实时算 Token 与费用 → 一键精简 → 复制回去发送",
    bannerNote: "适合 Grok Bot、Claude Desktop、ChatGPT Desktop、Cursor 这类装不了浏览器扩展的地方。",
    kicker: "网页试算 · 与插件同一套核心",
    title: "现场算 Token，也把提示词收短。",
    prompt: "提示词",
    paste: "粘贴",
    clear: "清空",
    trim: "✨ 一键精简",
    output: "预计输出",
    clipError: "浏览器没有开放剪贴板读取。可以在输入框里长按粘贴。",
    chars: "字符",
    openai: "OpenAI · 精确",
    claude: "Claude · 估算",
    gemini: "Gemini · 估算",
    bySimplified: " · 费用表按精简后",
    byOriginal: " · 费用表按原文",
    result: "精简结果",
    follow: "对照模型",
    empty: "（这段话里没有可删的寒暄）",
    copy: "一键复制回去",
    copied: "已复制",
    apply: "放回输入框重新计算",
    priceOriginal: "按原文计价",
    priceSimplified: "按精简后计价",
    showAll: "显示全部模型",
    caption: "多模型费用对比 · 核实于",
    model: "模型",
    tokens: "Token",
    inputCost: "输入费用",
    roundTrip: "往返费用",
    tier: "档位",
    unpublished: "长上下文价未公布",
  },
  install: {
    kicker: "大约 10 秒",
    title: "一键把 Token Counter 添加到 Chrome。",
    steps: [
      { title: "点击「Add to Chrome」", body: "本页任意安装按钮都会打开 Chrome 网上应用店里的 Token Counter 官方页面，点击「添加至 Chrome」。" },
      { title: "确认安装", body: "Chrome 弹出确认框时点击「添加扩展程序」。不用下载 ZIP，也不用开开发者模式。" },
      { title: "打开任意网页直接打字", body: "无需登录，在任何网页输入框打字即自动计算 Token 与费用；在 7 大 AI 网站自动启用完整面板。随时可通过插件弹窗或 Alt+Shift+T 一键开关。" },
    ],
    store: "从 Chrome 网上应用店安装，之后会自动更新。用 Edge 或想手动安装？",
    zipFallback: "下载 ZIP 安装包（开发者用）",
  },
  pricing: {
    kicker: "核实日期",
    title: "内置价格只来自官方文档。",
    lede: "标准档，每百万 tokens。超过阈值时按整次请求切换高档，不把前后两段拼在一起。xAI / Grok 的 API 价格不在这份核实表里。其他货币按「偏好」里的参考汇率换算显示。",
    all: "全部",
    searchPlaceholder: "搜索模型或 API ID",
    searchLabel: "搜索模型",
    caption: "核实价格",
    headers: ["模型", "API ID", "输入", "输出", "上下文", "说明", "来源"],
    official: "官方文档",
    showAllBtn: (count) => `展开全部 ${count} 个模型`,
    showLessBtn: "收起至常用模型",
    footnote: "表格默认显示标准短上下文 API 单价（每百万 tokens）；当输入超过模型阈值时，整次请求按长上下文档位计价。",
  },
  feedback: {
    kicker: "反馈",
    title: "帮助我们把 Token Counter 做得更好。",
    lede: "欢迎报告问题、提出新功能或反馈价格信息。只有在提交时才需要验证一次邮箱。",
    gateTitle: "验证邮箱后即可提交反馈",
    gateBody: "只需输入 6 位验证码确认身份，不会触发下载。",
    gateButton: "验证邮箱",
    verifiedAs: "已验证",
    categoryLabel: "类别",
    categories: { feature: "功能建议", bug: "问题反馈", pricing: "价格", other: "其他" },
    messageLabel: "你的反馈",
    placeholder: "告诉我们遇到的问题或希望看到的功能…",
    submit: "提交反馈",
    submitting: "发送中…",
    sent: "谢谢！我们已收到你的反馈 ✓",
    tooShort: "请至少输入 3 个字符。",
    errRate: "提交太频繁了，请稍后再试。",
    errGeneric: "出了点问题，请重试。",
    privacy: "我们会连同你的邮箱保存反馈以便跟进，请勿粘贴需要保密的提示词。",
  },
  prefs: {
    kicker: "保存在这台浏览器",
    title: "语言和货币。",
    lede: "默认是英文和美元。这里可以改成简体中文。核实表里的价格是美元，其他货币只按参考汇率换算显示。",
    syncNote: "装了 Token Counter 扩展时，这个页面会把选择同步过去。胶囊、对比、精简和弹窗会使用同一套语言和货币。",
    jpyNote: "日元金额写成 JP¥，以免和人民币 ¥ 混淆。",
    rateCaption: "参考汇率",
    source: "Frankfurter 参考汇率（仅供显示，不是实时行情，也不是账单币种）。",
  },
  auth: {
    modalTitle: "用邮箱注册或登录后即可下载",
    modalTitleVerify: "验证你的邮箱",
    modalSub: "输入邮箱获取 6 位验证码，启用 Token Counter 并每月自动收到一次 Token 与费用节省报告。",
    downloadGateSub: "用邮箱注册或登录免费账号，即可解锁 Chrome 应用商店下载。我们会向你的邮箱发送 6 位验证码。",
    unlockedTitle: "下载已解锁 ✓",
    unlockedBody: "你已登录，Chrome 应用商店应已在新标签页打开。如果没有打开，请点击下方按钮。",
    unlockedBlockedBody: "你已登录，但浏览器拦截了新标签页。请点击下方按钮打开 Chrome 应用商店。",
    unlockedCta: "打开 Chrome 应用商店",
    unlockedZipBody: "你已登录，ZIP 下载应已开始。如果没有开始，请点击下方按钮。",
    unlockedZipCta: "下载 ZIP 安装包（开发者用）",
    emailLabel: "邮箱地址",
    emailPlaceholder: "you@example.com",
    sendCode: "发送验证码",
    sending: "发送中…",
    codeLabel: "6 位验证码",
    codeSent: "验证码已发送至",
    verifyDownload: "验证并下载",
    verifyOnly: "验证邮箱",
    verifying: "验证中…",
    changeEmail: "更换邮箱",
    resend: "重新发送",
    privacy: "你的提示词绝不会离开浏览器，我们仅统计节省的 token 数量与费用汇总。",
    close: "关闭",
    savedLabel: "累计已省",
    sendPreview: "发送月报预览",
    sendingPreview: "发送中…",
    previewSent: "预览邮件已发送 ✓",
    signOut: "退出",
    errInvalidEmail: "请输入有效的邮箱地址。",
    errInvalidCode: "验证码不正确，请重新输入。",
    errExpired: "验证码已过期，请重新发送。",
    errRateLimit: "请求过于频繁，请稍后再试。",
    errGeneric: "操作失败，请稍后重试。",
  },
  plans: {
    kicker: "订阅方案",
    title: "基础计数永久免费，Pro 解锁无限次精简",
    lede: "所有主流 AI 网页的实时 Token 计数与模型比价永久免费；需要高频精简提示词省 Token 时，一键升级 Pro。",
    monthly: "按月付费",
    yearly: "按年付费",
    saveBadge: "省 47%",
    perMonth: "/ 月",
    perYear: "/ 年",
    equivPrefix: "折合",
    usdBillingNote: (usdAmount, intervalLabel) => `由 Stripe 按美元结算（${usdAmount}${intervalLabel}），随时可取消。`,
    freeName: "免费版 Free",
    freeTag: "满足日常 Token 计数与模型比价",
    freeCta: "免费下载插件",
    freeCurrent: "当前方案",
    freeFeatures: [
      "ChatGPT / Claude / Gemini / Grok / DeepSeek / Perplexity / Poe 实时 Token 与上下文进度条",
      "主流大模型费用实时对比",
      "每月 6 次免 Key 云端 AI 深度精简（含中译英省 Token 模式，每月 1 号重置）",
      "100% 本地分词计算，不上传提示词原文",
    ],
    proName: "Pro 会员",
    proBadge: "最受欢迎",
    proTag: "适合每天高频写提示词、持续省 Token 的重度用户",
    proCta: "升级 Pro",
    proCtaBusy: "正在跳转 Stripe…",
    proActiveBadge: "Pro 已生效",
    proRenews: (dateStr) => `下次续费：${dateStr}`,
    manageBilling: "管理订阅",
    manageBillingBusy: "正在打开账单门户…",
    proFeatures: [
      "包含免费版全部功能",
      "无限次免 Key 云端 AI 深度精简（极简压缩 / 转英文省 Token / 结构化要点）",
      "30 天消费趋势、按模型分布、CSV 导出与月度省钱报告",
      "优先支持与新 AI 平台适配抢先体验",
    ],
    quotaNote: (remaining, limit) => `本月免费精简额度：剩余 ${remaining} / ${limit} 次`,
    checkoutSuccessTitle: "欢迎加入 Token Counter Pro！",
    checkoutSuccessBody: "Stripe 付款已完成。Pro 权益会自动同步到你的已验证邮箱和浏览器插件中。",
    checkoutCanceledTitle: "已取消结账",
    checkoutCanceledBody: "本次未产生扣费，你可以随时回来升级 Pro。",
    verifyGateTitle: "升级前请先验证邮箱",
    verifyGateSub: "Pro 订阅会绑定到你的邮箱，验证后在浏览器插件中自动同步解锁无限次精简。",
    errCheckout: "暂时无法打开 Stripe 结账页，请稍后重试。",
    errPortal: "暂时无法打开订阅管理门户，如需帮助请联系 chuzoly.partners@gmail.com。",
  },
  sandbox: {
    kicker: "免安装在线试玩 · 即开即用",
    title: "直接粘贴提示词，体验实时算 Token 与一键精简。",
    sub: "支持中英文示例一键切换，多模型费用随右上角币种实时联动。",
    sampleEn: "English Sample",
    sampleZh: "简体中文示例",
    sampleEnText: "Hello! Could you please kindly help me write a really detailed, comprehensive, and clear summary of our Q4 product roadmap? Basically, I would really appreciate it if you could make sure to include the key milestones, estimated launch dates, top 3 engineering risks, and concrete action items for each team. Please keep the output in clean bullet points under 250 words. Thank you so much in advance!",
    sampleZhText: "你好呀！麻烦你能不能帮我非常详细、清楚地总结一下我们第四季度的产品路线图？基本上我希望你能确保把核心里程碑、预计上线时间、排名前三的研发风险，以及每个团队具体的待办事项都写进去。请用简洁的项目符号输出，字数控制在 300 字以内，非常感谢你的帮助！",
    trimBtn: "✨ 一键精简",
    undoBtn: "撤销",
    resetBtn: "重置示例",
    charsLabel: "字符数",
    tokensLabel: "Token（OpenAI）",
    deltaLabel: (before, after, pct, savedMoney) => `已精简：${before} → ${after} tokens（-${pct}%）· 预估省 ${savedMoney}`,
    noChange: "这段提示词已经很精炼，没有多余语气词了。",
  },
  savingsCard: {
    kicker: "可分享的省钱战报",
    title: "你的月度省钱战报卡。",
    sub: "一键下载 1200×630 高清战报 PNG，或直接分享到 X。",
    sampleBadge: "示例预览",
    verifiedBadge: "已验证月度节省",
    cardTitle: "AI Token 月度省钱战报",
    tokensLabel: "累计节省 Tokens",
    moneyLabel: "预估节省费用",
    trimsLabel: "精简次数",
    downloadPng: "下载战报图 PNG",
    shareX: "分享到 X",
    verifyCta: "验证邮箱即可记录你的真实省钱数据",
    tweet: (tokens, money, trims) => `这个月用 Token Counter 精简了 ${trims} 次提示词，累计省下 ${tokens} tokens（约 ${money}）！在线试玩：https://tokencounter.chuzoly.com`,
  },
  footer: {
    line: "Token Counter · https://tokencounter.chuzoly.com · 定价核实",
    privacy: "网页试算不会离开这台浏览器。插件里的 AI 深度提炼是可选项，只用你自己的 API Key。",
  },
};

export function copy(language: Language): Copy {
  return language === "zh" ? zh : en;
}
