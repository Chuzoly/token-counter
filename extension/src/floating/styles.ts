export const FLOATING_STYLES = `
.tc, .tc * { box-sizing: border-box; }
.tc {
  font: 12px/1.3 "Avenir Next", "Segoe UI", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif;
  color: #1a1633;
}
[hidden] { display: none !important; }
.pill {
  position: fixed;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 7px 0 9px;
  border-radius: 999px;
  background: rgba(255, 253, 248, 0.97);
  border: 1px solid rgba(26, 16, 92, 0.16);
  box-shadow: 0 8px 24px rgba(20, 12, 60, 0.16);
  white-space: nowrap;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  transition: opacity 0.25s ease, box-shadow 0.2s ease;
  opacity: 1;
}
.pill.idle { opacity: 0.62; }
.pill.idle:hover, .pill.idle:focus-within { opacity: 1; }
.pill.dragging { cursor: grabbing; opacity: 1; transition: none; }
.logo { display: inline-flex; width: 18px; height: 18px; flex: none; }
.logo svg { width: 18px; height: 18px; display: block; }
.logo.small, .logo.small svg { width: 16px; height: 16px; }
.label { color: #5d5678; font-weight: 600; }
.pill.active .label { display: none; }
.count { font-weight: 800; font-variant-numeric: tabular-nums; }
.cost { color: #4b3fb5; font-weight: 700; font-variant-numeric: tabular-nums; }
.model-btn {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  cursor: pointer;
  color: #4b3fb5;
  font-weight: 600;
  font-size: 11.5px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(75, 63, 181, 0.08);
  max-width: 145px;
  transition: background 0.15s ease;
}
.model-btn:hover { background: rgba(75, 63, 181, 0.16); }
.model-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.model-caret { font-size: 9px; opacity: 0.75; flex: none; }
.pill.idle .count, .pill.idle .cost, .pill.idle .model-btn { display: none; }
.actions { display: inline-flex; gap: 3px; margin-left: 2px; opacity: 0; transition: opacity 0.15s ease; }
.pill:hover .actions, .pill:focus-within .actions, .pill.active .actions { opacity: 1; }
.icon {
  all: unset;
  cursor: pointer;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  color: #5d5678;
  transition: background 0.15s ease, color 0.15s ease;
}
.icon:hover { background: rgba(75, 63, 181, 0.14); color: #1a1633; }
.menu {
  position: fixed;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px;
  border-radius: 12px;
  background: #fffdfb;
  border: 1px solid rgba(26, 16, 92, 0.14);
  box-shadow: 0 12px 32px rgba(20, 12, 60, 0.2);
  white-space: nowrap;
}
.menu button:not(.icon) {
  all: unset;
  cursor: pointer;
  padding: 5px 9px;
  border-radius: 8px;
  font-weight: 700;
  color: #2b2370;
  background: rgba(75, 63, 181, 0.08);
}
.menu button:not(.icon):hover { background: rgba(75, 63, 181, 0.18); }
.model-menu {
  position: fixed;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 5px;
  min-width: 190px;
  border-radius: 12px;
  background: #fffdfb;
  border: 1px solid rgba(26, 16, 92, 0.15);
  box-shadow: 0 12px 32px rgba(20, 12, 60, 0.22);
}
.model-opt {
  all: unset;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 9px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #1a1633;
}
.model-opt:hover { background: rgba(75, 63, 181, 0.1); }
.model-opt.selected { background: rgba(75, 63, 181, 0.14); color: #3a2ea6; }
.model-opt small { font-size: 10.5px; font-weight: 500; color: #6c6489; }
.edge-tab {
  all: unset;
  position: fixed;
  right: 0;
  width: 28px;
  height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px 0 0 10px;
  background: rgba(255, 253, 248, 0.96);
  border: 1px solid rgba(75, 63, 181, 0.28);
  border-right: 0;
  box-shadow: -3px 3px 14px rgba(20, 12, 60, 0.18);
  cursor: pointer;
  opacity: 0.88;
  touch-action: none;
  transition: opacity 0.2s ease, width 0.2s ease, background 0.2s ease;
}
.edge-tab:hover { opacity: 1; width: 32px; background: #ffffff; }

.ctx-wrap {
  display: inline-flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-width: 72px;
  max-width: 132px;
  padding: 0 2px;
}
.ctx-text {
  font-size: 10px;
  line-height: 1.1;
  font-weight: 600;
  color: #5d5678;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ctx-bar {
  display: block;
  width: 100%;
  height: 3px;
  border-radius: 999px;
  background: rgba(26, 16, 92, 0.12);
  overflow: hidden;
}
.ctx-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 0.2s ease, background-color 0.2s ease;
}
.ctx-fill.ok { background: #16a34a; }
.ctx-fill.warn { background: #d97706; }
.ctx-fill.high { background: #dc2626; }
.pill.idle .ctx-wrap { display: none; }
.rate-pop {
  position: fixed;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  max-width: 260px;
  border-radius: 12px;
  background: #fffdfb;
  border: 1px solid rgba(75, 63, 181, 0.22);
  box-shadow: 0 10px 28px rgba(20, 12, 60, 0.2);
}
.rate-msg {
  font-size: 11.5px;
  line-height: 1.35;
  font-weight: 600;
  color: #1a1633;
}
.rate-btns {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.rate-btn {
  all: unset;
  cursor: pointer;
  padding: 4px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  color: #ffffff;
  background: linear-gradient(135deg, #241680, #573fed);
}
.rate-btn:hover { opacity: 0.92; }
.rate-btn.ghost {
  color: #5d5678;
  background: rgba(75, 63, 181, 0.08);
}
.rate-btn.ghost:hover { background: rgba(75, 63, 181, 0.16); color: #1a1633; }

@media (prefers-color-scheme: dark) {
  .pill, .menu, .model-menu, .edge-tab { background: rgba(28, 25, 48, 0.96); color: #f1eeff; border-color: rgba(255, 255, 255, 0.16); }
  .label, .icon { color: #c8bdff; }
  .icon:hover { background: rgba(255, 255, 255, 0.14); color: #ffffff; }
  .cost { color: #b7adff; }
  .model-btn { color: #d8d0ff; background: rgba(155, 140, 255, 0.18); }
  .model-btn:hover { background: rgba(155, 140, 255, 0.28); }
  .menu button:not(.icon) { color: #e4deff; background: rgba(255, 255, 255, 0.08); }
  .model-opt { color: #f1eeff; }
  .model-opt:hover { background: rgba(255, 255, 255, 0.1); }
  .model-opt.selected { background: rgba(129, 114, 255, 0.28); color: #ffffff; }
  .model-opt small { color: #b3a8de; }
  .edge-tab { border-color: rgba(167, 155, 255, 0.35); }
  .edge-tab:hover { background: rgba(38, 34, 66, 0.98); }
  .ctx-text { color: #c8bdff; }
  .ctx-bar { background: rgba(255, 255, 255, 0.14); }
  .rate-pop { background: rgba(28, 25, 48, 0.98); border-color: rgba(167, 155, 255, 0.3); }
  .rate-msg { color: #f1eeff; }
  .rate-btn.ghost { color: #c8bdff; background: rgba(255, 255, 255, 0.08); }
  .rate-btn.ghost:hover { background: rgba(255, 255, 255, 0.16); color: #ffffff; }
}
`;
