import { CURRENCIES, PREFS_PAGE, type CurrencyCode, type Language } from "@token-counter/core/money";

export { PREFS_PAGE };

export interface UiCopy {
  compareTitle: string;
  trimButton: string;
  outputLabel: string;
  close: string;
  chars: string;
  exact: string;
  estimate: string;
  comparePrefix: string;
  modelFallback: string;
  grokNote: string;
  compareNote: string;
  inputWord: string;
  noSavings: string;
  trimTitle: string;
  trimHint: string;
  editorLabel: string;
  apply: string;
  undo: string;
  cancel: string;
  ai: string;
  aiFoot: string;
  replaced: string;
  writeFailed: string;
  undone: string;
  needKey: string;
  requesting: string;
  aiFailed: string;
  aiDone: string;
  verified: string;
  localBadge: string;
  sitesTitle: string;
  overridesTitle: string;
  inputPh: string;
  outputPh: string;
  saveOverride: string;
  clear: string;
  noOverrides: string;
  aiTitle: string;
  aiNote: string;
  keyPh: string;
  saveLocal: string;
  clearKey: string;
  keySaved: string;
  keyMissing: string;
  footer: string;
  permDenied: string;
  saved: string;
  cleared: string;
  changePrefs: string;
  resetPosition: string;
  resetPositionHint: string;
  dragHint: string;
  prefsLine: (currency: CurrencyCode) => string;
  quotaFree: (remaining: number, limit: number) => string;
  quotaPro: string;
  quotaLimitTitle: string;
  quotaLimitBody: string;
  upgradePro: string;
  proAiBtn: string;
  proAiBtnLocked: string;
  proAiRequesting: string;
  proAiDone: string;
  contextHighTip: string;
  pricingSynced: (date: string) => string;
  aiModeCompact: string;
  aiModeEnglish: string;
  aiModeStructured: string;
  aiTrimFreeBtn: (remaining: number, limit: number) => string;
  aiTrimProBtn: string;
  aiTrimSignInBtn: string;
  aiTrimExhaustedBtn: string;
  aiTrimRequesting: string;
  aiTrimDone: string;
  thresholdTip: (limit: string) => string;
}

const en: UiCopy = {
  compareTitle: "Compare model costs",
  trimButton: "✨ Trim",
  outputLabel: "Expected output tokens",
  close: "Close",
  resetPosition: "Reset position",
  resetPositionHint: "Double-click the logo to snap back beside the composer",
  dragHint: "Drag to move · double-click the logo to reset",
  chars: "chars",
  exact: "exact",
  estimate: "estimate",
  comparePrefix: "Compare",
  modelFallback: "Model",
  grokNote: "Grok, DeepSeek, Perplexity & Poe use your selected OpenAI, Anthropic, or Google model. You can override a rate in the popup.",
  compareNote: "Click a row to make it this site's default model. Cost uses each provider's own token estimate.",
  inputWord: "input",
  noSavings: "No tokens saved",
  trimTitle: "Trim preview",
  trimHint: "Instant local mode. The prompt is not uploaded. Edit the text before replacing.",
  editorLabel: "Trimmed prompt",
  apply: "Replace the composer",
  undo: "Undo",
  cancel: "Cancel",
  ai: "AI deep simplify",
  aiFoot: "Offline by default. Only AI deep simplify calls an official API, using the key stored on this device.",
  replaced: "Composer updated.",
  writeFailed: "The write was attempted, but the page may not have synced. Click the composer and try again.",
  undone: "Undone.",
  needKey: "Save your own API key in the toolbar popup first. Local trim does not need a key.",
  requesting: "Calling the official API…",
  aiFailed: "AI simplify failed",
  aiDone: "Deep simplify finished with your API key. The composer is unchanged.",
  verified: "Prices verified",
  localBadge: "100% local counting, nothing uploaded",
  sitesTitle: "Sites and default models",
  overridesTitle: "Custom rates (USD per million tokens)",
  inputPh: "Input $",
  outputPh: "Output $",
  saveOverride: "Save override",
  clear: "Clear",
  noOverrides: "No overrides. Every model uses the verified price from",
  aiTitle: "AI deep simplify (optional)",
  aiNote: "The key is written only to chrome.storage.local. It calls the official API only after you click AI deep simplify beside the composer.",
  keyPh: "Paste your own API key",
  saveLocal: "Save on this device",
  clearKey: "Clear key",
  keySaved: "Key saved (not shown again here)",
  keyMissing: "Not configured. Local trim still works.",
  footer: "ChatGPT, Claude, Gemini, and Grok on the web. Chrome / Edge.",
  permDenied: "Official API permission was not granted.",
  saved: "Saved.",
  cleared: "Cleared.",
  changePrefs: "Change Language & Currency on Website ↗",
  prefsLine: (currency) => `Language: English · Currency: ${label(currency)}`,
  quotaFree: (remaining, limit) => `${remaining} / ${limit} free trims left this month`,
  quotaPro: "Pro · Unlimited trims",
  quotaLimitTitle: "Monthly free trim limit reached (6 / 6)",
  quotaLimitBody: "Your 6 free trims reset on the 1st of next month. Upgrade to Pro ($2.99/mo or $19/yr) for unlimited prompt trimming.",
  upgradePro: "Upgrade to Pro ↗",
  proAiBtn: "✨ AI Deep Trim (Pro)",
  proAiBtnLocked: "🔒 ✨ AI Deep Trim (Pro)",
  proAiRequesting: "Compressing with Pro Cloud AI…",
  proAiDone: "Pro AI Deep Trim ready (not written to the composer yet).",
  contextHighTip: "Context usage is high (≥80%)",
  pricingSynced: (date) => `Prices synced: ${date}`,
  aiModeCompact: "Compact",
  aiModeEnglish: "To English (-40%)",
  aiModeStructured: "Structured",
  aiTrimFreeBtn: (remaining, limit) => `✨ AI Deep Trim (${remaining}/${limit} left)`,
  aiTrimProBtn: "✨ AI Deep Trim (Pro · Unlimited)",
  aiTrimSignInBtn: "Sign in free · 6 AI Deep Trims/mo",
  aiTrimExhaustedBtn: "🔒 0/6 left · Upgrade to Pro ↗",
  aiTrimRequesting: "Running Cloud AI Deep Trim…",
  aiTrimDone: "AI Deep Trim ready (review before replacing).",
  thresholdTip: (limit) => `Prompt exceeds threshold (> ${limit} tokens)`,
};

const zh: UiCopy = {
  compareTitle: "多模型费用对比",
  trimButton: "✨ 精简",
  outputLabel: "预计输出 tokens",
  close: "关闭",
  resetPosition: "复位",
  resetPositionHint: "双击 Logo 可回到输入框旁的默认位置",
  dragHint: "拖动可移动位置 · 双击 Logo 复位",
  chars: "字",
  exact: "精确",
  estimate: "估算",
  comparePrefix: "对照",
  modelFallback: "模型",
  grokNote: "Grok 网页没有核实过的 xAI 单价。下面比较的是 OpenAI / Anthropic / Google 官方价格，也可以在弹窗里覆盖单价。",
  compareNote: "点击一行即可换成这个站点的默认模型。费用按各家自己的分词估算。",
  inputWord: "输入",
  noSavings: "没有省下 token",
  trimTitle: "精简预览",
  trimHint: "本地即时模式，没有上传提示词。可先改文字再替换。",
  editorLabel: "精简后的提示词",
  apply: "一键替换输入框",
  undo: "撤销",
  cancel: "取消",
  ai: "AI 深度提炼",
  aiFoot: "默认不联网。只有点击 AI 深度提炼，才会用你保存在本机的 API Key 请求官方接口。",
  replaced: "已替换输入框。",
  writeFailed: "已尝试写入，但页面状态可能没有同步。请点一下输入框后再试。",
  undone: "已撤销。",
  needKey: "请先在工具栏弹窗里保存自己的 API Key。本地精简不需要密钥。",
  requesting: "正在请求官方 API…",
  aiFailed: "AI 提炼失败",
  aiDone: "已用你的 API Key 完成深度提炼，还没有写入输入框。",
  verified: "定价核实",
  localBadge: "100% 本地计算，零数据上传",
  sitesTitle: "网站开关与默认模型",
  overridesTitle: "自定义单价（美元 / 百万 tokens）",
  inputPh: "输入 $",
  outputPh: "输出 $",
  saveOverride: "保存覆盖",
  clear: "清除",
  noOverrides: "未覆盖，全部使用",
  aiTitle: "AI 深度提炼（可选）",
  aiNote: "密钥只写入 chrome.storage.local。只有你在输入框旁点击「AI 深度提炼」时，才会直接请求官方 API。",
  keyPh: "粘贴你自己的 API Key",
  saveLocal: "保存到本机",
  clearKey: "清除密钥",
  keySaved: "已保存密钥（不在这里回显）",
  keyMissing: "未配置，本地精简仍可用",
  footer: "支持 ChatGPT、Claude、Gemini、Grok、DeepSeek、Perplexity、Poe。Chrome / Edge。",
  permDenied: "未授予官方 API 权限。",
  saved: "已保存。",
  cleared: "已清除。",
  changePrefs: "在网站上更改语言和货币 ↗",
  prefsLine: (currency) => `语言：简体中文 · 货币：${label(currency)}`,
  quotaFree: (remaining, limit) => `本月剩余 ${remaining} / ${limit} 次免费精简`,
  quotaPro: "Pro · 无限次精简",
  quotaLimitTitle: "本月免费精简次数已用完（6 / 6）",
  quotaLimitBody: "免费版每月 1 号自动重置 6 次额度。升级 Pro（$2.99/月 或 $19/年）即可解锁无限次精简。",
  upgradePro: "升级 Pro 解锁无限次 ↗",
  proAiBtn: "✨ AI 深度精简（Pro）",
  proAiBtnLocked: "🔒 ✨ AI 深度精简（Pro）",
  proAiRequesting: "正在通过 Pro 云端 AI 深度精简…",
  proAiDone: "已完成 Pro AI 深度精简，还没有写入输入框。",
  contextHighTip: "当前对话上下文占比偏高（≥80%）",
  pricingSynced: (date) => `定价已同步：${date}`,
  aiModeCompact: "极简压缩",
  aiModeEnglish: "转英文省 Token",
  aiModeStructured: "结构化要点",
  aiTrimFreeBtn: (remaining, limit) => `✨ AI 深度精简（剩余 ${remaining}/${limit} 次）`,
  aiTrimProBtn: "✨ AI 深度精简（Pro · 无限次）",
  aiTrimSignInBtn: "免费登录 · 每月 6 次 AI 深度精简",
  aiTrimExhaustedBtn: "🔒 本月已用完（0/6）· 升级 Pro ↗",
  aiTrimRequesting: "正在通过云端 AI 深度精简…",
  aiTrimDone: "AI 深度精简已完成，可先微调再替换输入框。",
  thresholdTip: (limit) => `当前输入超过预警阈值（> ${limit} tokens）`,
};

function label(currency: CurrencyCode): string {
  return CURRENCIES.find((item) => item.code === currency)?.switcherLabel ?? currency;
}

export function uiCopy(language: Language): UiCopy {
  return language === "zh" ? zh : en;
}
