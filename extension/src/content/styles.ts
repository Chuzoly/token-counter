export const STYLES = `
:host {
  all: initial;
  position: fixed;
  z-index: 2147483646;
  pointer-events: none;
}
.wrap, .wrap * { box-sizing: border-box; }
.wrap {
  --bg: rgba(255, 253, 248, 0.97);
  --fg: #1a1633;
  --muted: #5d5678;
  --line: rgba(26, 16, 92, 0.14);
  --card: #fffdfb;
  --shadow: 0 16px 40px rgba(20, 12, 60, 0.18);
  color: var(--fg);
  font: 13px/1.45 "Avenir Next", "Segoe UI", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif;
  pointer-events: none;
}
.wrap.dark {
  --bg: rgba(18, 14, 40, 0.94);
  --fg: #f4f0ff;
  --muted: #b7b0d4;
  --line: rgba(255, 255, 255, 0.12);
  --card: #241c48;
  --shadow: 0 16px 40px rgba(0, 0, 0, 0.4);
}
.pill, .sheet, .scrim { pointer-events: auto; }
.pill {
  display: flex;
  align-items: center;
  gap: 6px;
  width: max-content;
  max-width: min(560px, calc(100vw - 16px));
  padding: 4px 4px 4px 8px;
  border-radius: 999px;
  background: var(--bg);
  color: var(--fg);
  border: 1px solid var(--line);
  box-shadow: var(--shadow);
  backdrop-filter: blur(10px);
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.pill.dragging {
  cursor: grabbing;
  box-shadow: 0 20px 48px rgba(20, 12, 60, 0.28);
}
.pill.dragging .stats, .pill.dragging .trim-btn { cursor: grabbing; }
.grip {
  flex: none;
  width: 6px;
  height: 14px;
  margin-right: -2px;
  opacity: 0.32;
  background-image: radial-gradient(currentColor 1px, transparent 1.3px);
  background-size: 3px 3.5px;
  background-position: 0 0;
  transition: opacity 0.15s;
}
.pill:hover .grip { opacity: 0.6; }
.logo { cursor: grab; }
.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.reset-pos {
  font-size: 12px;
  padding: 4px 10px;
  white-space: nowrap;
}
.logo { width: 18px; height: 18px; display: block; flex: none; }
.logo svg { width: 18px; height: 18px; display: block; }
.stats {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 4px 4px;
  cursor: pointer;
}
.model { font-weight: 700; white-space: nowrap; }
.chars, .tokens, .cost { white-space: nowrap; font-variant-numeric: tabular-nums; }
.acc {
  font-style: normal;
  font-size: 10px;
  letter-spacing: 0.04em;
  border-radius: 999px;
  padding: 1px 5px;
  background: rgba(87, 63, 237, 0.12);
  color: #3a2ad4;
}
.wrap.dark .acc { color: #d9d0ff; background: rgba(255,255,255,0.08); }
.sep { color: var(--muted); }
.trim-btn, .primary, .ghost, .ai {
  appearance: none;
  border: 0;
  cursor: pointer;
  font: inherit;
}
.trim-btn, .primary {
  border-radius: 999px;
  background: linear-gradient(135deg, #241680, #573fed);
  color: white;
  font-weight: 700;
  padding: 6px 10px;
}
.trim-btn:hover, .primary:hover { filter: brightness(1.08); }
.scrim {
  position: fixed;
  inset: 0;
  background: rgba(16, 12, 36, 0.28);
}
.sheet {
  position: fixed;
  left: 8px;
  top: 8px;
  width: min(960px, calc(100vw - 20px));
  max-height: min(70vh, 640px);
  overflow: auto;
  background: var(--card);
  color: var(--fg);
  border: 1px solid var(--line);
  border-radius: 18px;
  box-shadow: var(--shadow);
  padding: 14px;
}
.trim { width: min(460px, calc(100vw - 20px)); }
.sheet h2 { margin: 0; font-size: 15px; }
.sub, .hint, .warn { color: var(--muted); margin: 4px 0 10px; font-size: 12px; }
.columns { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
@media (max-width: 760px) { .columns { grid-template-columns: 1fr; } }
.col h3 { margin: 0 0 4px; font-size: 12px; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
.token-line { margin: 0 0 8px; font-size: 12px; }
.row {
  width: 100%;
  text-align: left;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  font: inherit;
  border-radius: 10px;
  padding: 7px 8px;
  cursor: pointer;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 2px 8px;
}
.row strong { font-size: 13px; }
.row em { grid-column: 1 / -1; font-style: normal; color: var(--muted); font-size: 11px; }
.row b { font-variant-numeric: tabular-nums; }
.row.active { border-color: #573fed; background: rgba(87, 63, 237, 0.08); }
.output-row, .actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.output-row { margin-bottom: 10px; }
input[type="number"], select, textarea, input[type="text"], input[type="password"] {
  font: inherit;
  color: inherit;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 6px 8px;
}
textarea { width: 100%; min-height: 140px; resize: vertical; }
.badge {
  display: inline-flex;
  margin: 0 0 8px;
  padding: 4px 8px;
  border-radius: 999px;
  background: #e7f8ee;
  color: #0d6b3c;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.wrap.dark .badge { background: rgba(40, 140, 90, 0.2); color: #b7f0d0; }
.ghost {
  background: transparent;
  color: inherit;
  border-radius: 999px;
  padding: 6px 10px;
  border: 1px solid var(--line);
}
.ghost:disabled { opacity: 0.45; cursor: default; }
.ai { margin-top: 8px; background: transparent; color: #4c3ad4; font-weight: 700; padding: 0; }
.wrap.dark .ai { color: #c8bdff; }
.error { color: #9c3b2e; min-height: 1em; font-size: 12px; }
.foot { margin-top: 8px; color: var(--muted); font-size: 11px; }
.prefs-meta { margin: 6px 0; color: var(--muted); font-size: 12px; }
.prefs-link { display: inline-flex; margin-top: 8px; color: #4c3ad4; font-weight: 700; text-decoration: none; }
.wrap.dark .prefs-link { color: #c8bdff; }

.quota-line {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
  margin: 0 0 8px;
  background: rgba(99, 102, 241, 0.1);
  color: #4338ca;
}
.wrap.dark .quota-line { background: rgba(129, 140, 248, 0.18); color: #c7d2fe; }
.quota-line.pro { background: rgba(16, 185, 129, 0.14); color: #047857; }
.wrap.dark .quota-line.pro { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }
.quota-line.limit { background: rgba(220, 38, 38, 0.12); color: #b91c1c; }
.wrap.dark .quota-line.limit { background: rgba(248, 113, 113, 0.2); color: #fca5a5; }
.upgrade-card {
  margin: 8px 0 10px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid rgba(79, 70, 229, 0.35);
  background: rgba(79, 70, 229, 0.06);
  display: grid;
  gap: 6px;
}
.wrap.dark .upgrade-card { background: rgba(99, 102, 241, 0.15); border-color: rgba(129, 140, 248, 0.45); }
.upgrade-card[hidden] { display: none; }
.upgrade-title { margin: 0; font-size: 12px; font-weight: 700; }
.upgrade-body { margin: 0; font-size: 11px; opacity: 0.85; line-height: 1.45; }
.upgrade-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 7px 12px;
  border-radius: 8px;
  background: #4f46e5;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  border: 0;
  cursor: pointer;
}
.upgrade-btn:hover { background: #4338ca; }

.ctx-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  display: inline-block;
  margin-left: 2px;
  flex: none;
}
.ctx-dot.warn { background: #d97706; box-shadow: 0 0 0 2px rgba(217, 119, 6, 0.22); }
.ctx-dot.high { background: #dc2626; box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.25); }
.context-box {
  margin: 0 0 10px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--tc-soft, rgba(15, 23, 42, 0.04));
  border: 1px solid var(--tc-line, rgba(15, 23, 42, 0.08));
}
.context-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 600;
  margin-bottom: 6px;
}
.context-bar {
  height: 6px;
  width: 100%;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.24);
  overflow: hidden;
}
.context-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 160ms ease, background-color 160ms ease;
}
.context-fill.ok { background: #16a34a; }
.context-fill.warn { background: #d97706; }
.context-fill.high { background: #dc2626; }
.pro-ai {
  width: 100%;
  margin-top: 8px;
  padding: 8px 12px;
  border-radius: 9px;
  border: 1px solid rgba(79, 70, 229, 0.35);
  background: linear-gradient(135deg, #4f46e5, #6366f1);
  color: #ffffff;
  font: 600 12.5px/1.3 inherit;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.pro-ai:hover { filter: brightness(1.06); }
.pro-ai:disabled { opacity: 0.6; cursor: wait; }
.pro-ai.locked {
  background: rgba(79, 70, 229, 0.09);
  color: #4338ca;
  border-style: dashed;
}
.wrap.dark .pro-ai.locked {
  background: rgba(129, 140, 248, 0.14);
  color: #c7d2fe;
  border-color: rgba(129, 140, 248, 0.38);
}
.pill.threshold-warn {
  border-color: #d97706;
  box-shadow: 0 0 0 2px rgba(217, 119, 6, 0.24), var(--shadow);
}
.pill.threshold-danger {
  border-color: #dc2626;
  box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.28), var(--shadow);
}
.threshold-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  margin-left: 2px;
}
.pill.threshold-warn .threshold-badge {
  background: rgba(217, 119, 6, 0.16);
  color: #b45309;
}
.pill.threshold-danger .threshold-badge {
  background: rgba(220, 38, 38, 0.16);
  color: #b91c1c;
}
.wrap.dark .pill.threshold-warn .threshold-badge { color: #fbbf24; }
.wrap.dark .pill.threshold-danger .threshold-badge { color: #fca5a5; }
.ai-trim-box {
  margin-top: 8px;
  padding: 8px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: rgba(79, 70, 229, 0.04);
  display: grid;
  gap: 7px;
}
.wrap.dark .ai-trim-box { background: rgba(129, 140, 248, 0.08); }
.mode-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.mode-pill {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--fg);
  border-radius: 999px;
  padding: 4px 9px;
  font: 600 11.5px/1.2 inherit;
  cursor: pointer;
}
.mode-pill.active {
  background: #4f46e5;
  color: #ffffff;
  border-color: #4f46e5;
}
.ai-trim-box .pro-ai { margin-top: 0; }

.pill { max-width: min(720px, calc(100vw - 16px)); }
.pill-context { display: inline-flex; flex-direction: column; gap: 2px; flex: none; font-size: 10px; line-height: 1.1; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.pill-context-bar { display: block; height: 3px; width: 100%; border-radius: 999px; background: rgba(148, 163, 184, 0.24); overflow: hidden; }
`;
