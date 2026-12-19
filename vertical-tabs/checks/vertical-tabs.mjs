// Starts the built VS Code's own web server with a throwaway profile, opens it in headless
// Chrome on a folder with four files, opens them, and measures the editor group as drawn:
// the column of vertical tabs, its rows, the tab bar and the editor. Clicks, typing and
// keys are real input events. The workbench is the same code as in the desktop app.
//
//   node vertical-tabs.mjs stock     without the setting, the tabs stay in the tab bar above the editor  (guard)
//   node vertical-tabs.mjs vertical  workbench.editor.verticalTabs: a column of tabs on the left of the editor: order, active,
//                                    preview, click, dirty, close, middle-click, a new width and turning it off apply live  (proof)
//   node vertical-tabs.mjs groups    split editor groups each show a column with their own editors  (proof)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const mode = process.argv[2];
if (!["stock", "vertical", "groups"].includes(mode)) {
  console.error("usage: node vertical-tabs.mjs stock|vertical|groups");
  process.exit(2);
}
const app = process.cwd();
const main = path.join(app, "out/server-main.js");
if (!fs.existsSync(main)) {
  console.error("no built VS Code in " + app + " (run the build first)");
  process.exit(2);
}
const browser = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].find((c) => c && fs.existsSync(c));
if (!browser) {
  console.error("no Chrome/Chromium found; set CHROME");
  process.exit(2);
}

// inside the app's own ignored build folder: a short path, which the server needs for its sockets
fs.mkdirSync(path.join(app, ".build"), { recursive: true });
const dir = fs.mkdtempSync(path.join(app, ".build", "vt-"));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "vt-chrome-"));
const settings = path.join(dir, "data/data/Machine/settings.json");
const work = path.join(dir, "work");
fs.mkdirSync(path.dirname(settings), { recursive: true });
fs.mkdirSync(work);
for (const n of ["a", "b", "c", "d"]) fs.writeFileSync(path.join(work, n + ".txt"), "file " + n + "\n");
const base = {
  "workbench.startupEditor": "none", "telemetry.telemetryLevel": "off", "extensions.autoCheckUpdates": false,
  "workbench.secondarySideBar.defaultVisibility": "hidden", "chat.disableAIFeatures": true,
  // as in the desktop app: the web build saves by itself after a second, which would end the dirty state at once
  "files.autoSave": "off",
  // shows in the page title once the settings, which come from the server, have arrived
  "window.title": "vertical-tabs-check ${activeEditorShort}",
};
const MORE = mode === "stock" ? {} : { "workbench.editor.verticalTabs": true };
const write = (more = {}) => fs.writeFileSync(settings, JSON.stringify({ ...base, ...more }));
write(MORE);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let log = "";
const start = (command, args, env = {}) => {
  const child = spawn(command, args, { cwd: app, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  return child;
};
const server = start(process.execPath, [main, "--host", "127.0.0.1", "--port", "0", "--without-connection-token", "--accept-server-license-terms",
  "--server-data-dir", path.join(dir, "data"), "--telemetry-level", "off"], { NODE_ENV: "development", VSCODE_DEV: "1" });
// --no-sandbox: a browser cannot start its own sandbox inside the operating-system sandbox this check runs in
const chrome = start(browser, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter", "--disable-breakpad",
  "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--disable-sync",
  "--window-size=1280,800", "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank"]);
const end = async (code) => {
  for (const child of [chrome, server]) { try { child.kill("SIGKILL"); } catch {} }
  await sleep(1500);
  for (const d of [dir, profile]) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
  process.exit(code);
};
const fail = (message) => { console.error("FAIL: " + message); return end(1); };
const until = async (what, seconds, f) => {
  for (let i = 0; i < seconds * 4; i++) { const v = await f().catch(() => null); if (v) return v; await sleep(250); }
  console.error(log.slice(-1500));
  await fail(what);
};

const web = await until("the VS Code server did not start", 60, async () => /Extension host agent listening on (\d+)/.exec(log)?.[1]);
const port = await until("the browser did not start", 60, async () => /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(log)?.[1]);
const page = await until("no browser page", 30, async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d.result ?? {}); waiting.delete(d.id); };
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result?.value;
const file = "vscode-remote://127.0.0.1:" + web + path.join(work, "a.txt");
await send("Page.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${web}/?folder=${encodeURIComponent(work)}&payload=${encodeURIComponent(JSON.stringify([["openFile", file]]))}` });
await send("DOM.enable");
await send("CSS.enable");




const box = (selector) => js(`(() => { const e = ${selector}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
const mouse = async (type, x, y, button = "left", clickCount = 1) => send("Input.dispatchMouseEvent", { type, x, y, button, buttons: type === "mouseReleased" ? 0 : (button === "middle" ? 4 : 1), clickCount });
const click = async (b, { button = "left", count = 1 } = {}) => {
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  for (let c = 1; c <= count; c++) { await mouse("mousePressed", x, y, button, c); await mouse("mouseReleased", x, y, button, c); }
};
const key = async (k, code, keyCode) => {
  await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: k, code, windowsVirtualKeyCode: keyCode });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: keyCode });
};
const title = () => js("document.title");
// each editor group as drawn: its box, the column of vertical tabs and its rows, the tabs in the tab bar, the editor's box
const groups = () => js(`(() => [...document.querySelectorAll(".part.editor .editor-group-container")].filter(g => g.getBoundingClientRect().width > 0).map(g => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) } : null; };
  const col = g.querySelector(":scope > .vertical-tabs");
  return {
    box: r(g), column: r(col), editor: r(g.querySelector(":scope > .editor-container")), title: r(g.querySelector(":scope > .title")),
    rows: col ? [...col.querySelectorAll(".vertical-tab")].map(t => ({ name: t.querySelector(".label-name")?.textContent ?? "", box: r(t), active: t.getAttribute("aria-selected") === "true",
      italic: !!t.querySelector(".monaco-icon-label.italic"), dirty: t.classList.contains("dirty") && !!t.querySelector(".vertical-tab-dirty") })) : [],
    tabs: [...g.querySelectorAll(":scope > .title .tabs-container > .tab")].map(t => ({ name: t.querySelector(".label-name")?.textContent ?? "", box: r(t) })),
  };
}))()`);
const row = (g, name) => `[...document.querySelectorAll(".part.editor .editor-group-container")].filter(g => g.getBoundingClientRect().width > 0)[${g}]?.querySelector(":scope > .vertical-tabs") && [...[...document.querySelectorAll(".part.editor .editor-group-container")].filter(g => g.getBoundingClientRect().width > 0)[${g}].querySelectorAll(":scope > .vertical-tabs .vertical-tab")].find(t => t.querySelector(".label-name")?.textContent === "${name}")`;
const explorerRow = (name) => `[...document.querySelectorAll(".explorer-folders-view .monaco-list-row")].find(r => r.querySelector(".label-name")?.textContent === "${name}")`;
const names = (g) => (g.rows.length ? g.rows : g.tabs).map((t) => t.name).join(",");
const show = (gs) => JSON.stringify(gs.map((g) => ({ box: g.box, column: g.column, editor: g.editor, title: g.title, rows: g.rows.map((t) => `${t.name}${t.active ? "*" : ""}${t.italic ? "(i)" : ""}${t.dirty ? "(dirty)" : ""}@${t.box?.x},${t.box?.y}`), tabs: g.tabs.map((t) => `${t.name}@${t.box?.x},${t.box?.y}`) })));

await until("the window did not get its settings", 60, async () => (await title())?.startsWith("vertical-tabs-check") && (await title()).includes("a.txt"));
await until("the Explorer did not list the files", 30, () => box(explorerRow("d.txt")));
await sleep(1000);
// b and c pinned (double click), d as a preview (single click)
for (const n of ["b.txt", "c.txt"]) {
  await click(await box(explorerRow(n)), { count: 2 });
  await until(`${n} did not open`, 20, async () => (await title()).includes(n));
}
await click(await box(explorerRow("d.txt")));
await until("d.txt did not open", 20, async () => (await title()).includes("d.txt"));
await sleep(1200);

if (mode === "stock") {
  const [g, ...more] = await groups();
  if (more.length) await fail("one editor group expected: " + show([g, ...more]));
  if (g.column) await fail("without the setting there should be no column of tabs: " + show([g]));
  if (names(g) !== "a.txt,b.txt,c.txt,d.txt") await fail("the tab bar should hold a.txt, b.txt, c.txt and d.txt: " + show([g]));
  const ys = new Set(g.tabs.map((t) => t.box.y));
  if (ys.size !== 1 || !g.tabs.every((t, i) => i === 0 || t.box.x > g.tabs[i - 1].box.x)) await fail("the tabs should be in one row, left to right: " + show([g]));
  if (g.editor.x !== g.box.x || g.tabs[0].box.y >= g.editor.y) await fail("the tab bar should be above the editor, which starts at the group's left edge: " + show([g]));
  console.log("OK: without the setting, the four tabs stay in one row in the tab bar above the editor, and the editor starts at the group's left edge");
  await end(0);
}

const checkColumn = (g, width, what) => {
  const c = g.column, e = g.editor;
  if (!c) return `no column of tabs ${what}`;
  if (Math.abs(c.w - width) > 1) return `the column should be ${width}px wide ${what}`;
  if (c.x !== g.box.x || c.y !== g.box.y || Math.abs(c.h - g.box.h) > 1) return `the column should run down the whole left side of its group ${what}`;
  if (!e || e.x < c.x + c.w - 1 || Math.abs(e.x + e.w - (g.box.x + g.box.w)) > 1) return `the editor should fill the rest of the group, right of the column ${what}`;
  if (g.title && g.title.x < c.x + c.w - 1) return `the tab bar should be right of the column ${what}`;
  if (g.tabs.length) return `the tab bar should show the active editor only, not ${g.tabs.length} tabs, ${what}`;
  for (const [i, t] of g.rows.entries()) {
    if (!t.box || t.box.x < c.x || t.box.x + t.box.w > c.x + c.w + 1) return `the row ${t.name} should be inside the column ${what}`;
    if (i > 0 && t.box.y < g.rows[i - 1].box.y + g.rows[i - 1].box.h - 1) return `the rows should be one under the other ${what}`;
  }
  return null;
};

if (mode === "groups") {
  // split: View: Split Editor Right, from the command palette
  await key("F1", "F1", 112);
  await until("the command palette did not open", 10, () => box(`document.querySelector(".quick-input-widget .quick-input-box input")`));
  await send("Input.insertText", { text: "View: Split Editor Right" });
  await sleep(800);
  await key("Enter", "Enter", 13);
  await until("the editor did not split", 20, async () => (await groups()).length === 2);
  // the new group, on the right, is active: open b there
  await click(await box(explorerRow("b.txt")), { count: 2 });
  await sleep(1500);
  const gs = await groups();
  const [left, right] = gs.sort((x, y) => x.box.x - y.box.x);
  for (const [g, what] of [[left, "in the left group"], [right, "in the right group"]]) {
    // 200px, or less where the group is narrow: the editor keeps its minimum width of 220px
    const problem = checkColumn(g, Math.min(200, g.box.w - 220), what);
    if (problem) await fail(problem + ": " + show(gs));
  }
  if (names(left) !== "a.txt,b.txt,c.txt,d.txt" || names(right) !== "d.txt,b.txt") await fail("each group should list its own editors (left: a, b, c, d; right: d, b): " + show(gs));
  if (!right.rows.find((t) => t.name === "b.txt")?.active || !left.rows.find((t) => t.name === "d.txt")?.active) await fail("each group should mark its own active editor: " + show(gs));
  console.log("OK: after a split, each editor group has its own column (200px, narrower where the group is narrow, so the editor keeps its 220px minimum) of vertical tabs listing its own editors (left: a, b, c, d; right: d, b) and marking its own active editor, with its editor beside it");
  await end(0);
}

// mode vertical
let [g] = await groups();
let problem = checkColumn(g, 200, "with the setting on");
if (problem) await fail(problem + ": " + show([g]));
if (names(g) !== "a.txt,b.txt,c.txt,d.txt") await fail("the column should list a.txt, b.txt, c.txt, d.txt in tab order: " + show([g]));
const d = g.rows[3];
if (!d.active || g.rows.filter((t) => t.active).length !== 1) await fail("d.txt, the active editor, should be the one marked active: " + show([g]));
if (!d.italic || g.rows.slice(0, 3).some((t) => t.italic)) await fail("only d.txt, opened as a preview, should be in italics: " + show([g]));

// a click on a row opens its editor
await click(await box(row(0, "a.txt")));
await until("clicking a.txt in the column did not open it", 20, async () => (await title()).includes("a.txt") && (await groups())[0].rows[0].active);

// typing marks it dirty
await click(await box(`document.querySelector(".part.editor .editor-group-container .editor-container .monaco-editor .view-lines")`));
for (const ch of "more") {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: ch, text: ch, code: "Key" + ch.toUpperCase(), windowsVirtualKeyCode: ch.toUpperCase().charCodeAt(0) });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: ch, code: "Key" + ch.toUpperCase(), windowsVirtualKeyCode: ch.toUpperCase().charCodeAt(0) });
}
for (let i = 0; i < 80 && !(await groups())[0].rows[0].dirty; i++) await sleep(250);
if (!(await groups())[0].rows[0].dirty) await fail("an edit to a.txt did not mark its row dirty: " + show(await groups()) + " title " + (await title()) + " focus " + (await js("document.activeElement?.className")) + " text " + (await js(`document.querySelector(".part.editor .editor-group-container .view-lines")?.textContent`)));

// the close button of b, and a middle click on c, close them
const b = await box(row(0, "b.txt"));
await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: b.x + b.w / 2, y: b.y + b.h / 2 });
await sleep(300);
await click(await box(`(${row(0, "b.txt")})?.querySelector(".vertical-tab-close")`));
await until("the close button did not close b.txt", 20, async () => names((await groups())[0]) === "a.txt,c.txt,d.txt");
await click(await box(row(0, "c.txt")), { button: "middle" });
await until("a middle click did not close c.txt", 20, async () => names((await groups())[0]) === "a.txt,d.txt");

// a new width, then off, live
write({ ...MORE, "workbench.editor.verticalTabsWidth": 280 });
await until("workbench.editor.verticalTabsWidth 280 did not widen the column", 30, async () => (await groups())[0].column?.w === 280);
[g] = await groups();
problem = checkColumn(g, 280, "at 280px");
if (problem) await fail(problem + ": " + show([g]));
write({ "workbench.editor.verticalTabs": false });
await until("turning the setting off did not bring the tabs back to the tab bar", 30, async () => { const [x] = await groups(); return !x.column && x.tabs.map((t) => t.name).join(",") === "a.txt,d.txt"; });
[g] = await groups();
if (g.editor.x !== g.box.x) await fail("with the setting off the editor should start at the group's left edge again: " + show([g]));
console.log("OK: workbench.editor.verticalTabs shows a 200px column of tabs down the left of the editor group with a.txt, b.txt, c.txt, d.txt in order, the active one marked and the preview in italics, and the tab bar showing the active editor only; a click opens an editor, an edit marks its row dirty, the close button and a middle click close editors, verticalTabsWidth 280 widens the column, and turning it off brings the tabs back to the tab bar, all live");
await end(0);
