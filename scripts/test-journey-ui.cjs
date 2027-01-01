// Run with Node 22.15+ and jsdom@26 on NODE_PATH:
// node scripts/test-journey-ui.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { registerHooks } = require("node:module");
const { fileURLToPath } = require("node:url");
const ts = require("typescript");
const React = require("react");
const { JSDOM } = require("jsdom");
const { act, createElement } = React;

const { window } = new JSDOM('<div id="root"></div>', {
  url: "https://example.org/read?day=94&from=home#reading",
  pretendToBeVisual: true,
});
Object.assign(global, { window, IS_REACT_ACT_ENVIRONMENT: true });
for (const key of [
  "Event",
  "CustomEvent",
  "document",
  "location",
  "localStorage",
  "HTMLElement",
  "history",
  "getComputedStyle",
]) {
  global[key] = window[key];
}
global.ResizeObserver = class {
  observe() {}
  disconnect() {}
};
window.matchMedia = () => ({ matches: true });
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
document.fonts = { ready: Promise.resolve() };
const root = require("react-dom/client").createRoot(document.getElementById("root"));

// Load the reader and home hooks directly, without connecting to Supabase.
const src = path.resolve(__dirname, "../src");
registerHooks({
  resolve(id, ctx, next) {
    if (id.startsWith("@/")) id = path.resolve(src, id.slice(2));
    if (id.startsWith(".") && ctx.parentURL?.startsWith("file:")) {
      const parent = fileURLToPath(ctx.parentURL);
      if (parent.startsWith(src + path.sep)) id = path.resolve(path.dirname(parent), id);
    }
    if (id.startsWith(src + path.sep) && !path.extname(id)) {
      id += fs.existsSync(id + ".ts") ? ".ts" : ".tsx";
    }
    return next(id, ctx);
  },
  load(url, ctx, next) {
    if (!/\.tsx?$/.test(url)) return next(url, ctx);
    const fileName = fileURLToPath(url);
    const { outputText } = ts.transpileModule(fs.readFileSync(fileName, "utf8"), {
      fileName,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2021,
        esModuleInterop: true,
        jsx: ts.JsxEmit.ReactJSX,
      },
    });
    return { format: "commonjs", source: outputText, shortCircuit: true };
  },
});
function mock(id, exports) {
  const filename = require.resolve(id);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
}

const auth = { authUser: { id: "reader" }, isAuthLoading: false };
global.sessionStorage = window.sessionStorage;
sessionStorage.setItem("hasSeenSplash", "true");
let params = new URLSearchParams();
const router = {
  replace: (href) => {
    params = new URL(href, location.href).searchParams;
  },
};
mock("next/navigation", { useRouter: () => router, useSearchParams: () => params });
mock("next/link", ({ children, replace, prefetch, ...props }) => createElement("a", props, children));
mock("@/components/AuthProvider", { useAuth: () => auth });
mock("@/components/notifications/NotificationBell", () => null);
mock("@/components/home/ScheduleBottomSheet", () => null);
mock("@/components/home/SplashScreen", () => null);
mock("@/hooks/useHomeDashboard", {
  useHomeDashboard: () => ({
    router,
    settings: { startDate: "2027-01-01" },
    records: {},
    oneVerseRecords: {},
    authUser: { id: "reader", name: "테스트" },
  }),
});
mock("@/app/journey/journey.css", {});
const current = {
  id: "live",
  start: "2027-01-01",
  closed: null,
  days: [],
  verses: 0,
  memory: 0,
  marks: 0,
  memos: 0,
  history: 0,
  likes: 0,
};
const done = {
  ...current,
  id: "past",
  start: "2025-01-01",
  closed: "2026-03-01T00:00:00Z",
  verses: 1,
  memos: 1,
  days: Array.from({ length: 365 }, (_, i) => [
    i + 1,
    new Date(Date.UTC(2025, 0, i === 364 ? 410 : i + 1)).toISOString(),
  ]),
};
let attempts = 0,
  deleted = false;
mock("@/lib/supabase", {
  supabase: {
    rpc: async (name, args) => {
      assert.equal(args.p_owner, "reader");
      if (name === "reading_journeys")
        return ++attempts === 1 ? { error: "offline" } : { data: deleted ? [current] : [current, done] };
      if (name === "reading_journey_detail")
        return {
          data: {
            records: [
              {
                day_index: 1,
                one_verse: {
                  trackType: "구약",
                  book: "창세기",
                  chapter: 1,
                  verse: 1,
                  chunks: [],
                  rawText: "본문",
                  displayText: "본문",
                  reference: "창세기 1장 1절",
                  memo: { prayer: "나의 기도" },
                },
              },
            ],
            marks: [],
            history: [],
          },
        };
      assert.equal(name, "delete_reading_archive");
      assert.equal(args.p_id, "past");
      deleted = true;
      return { data: true };
    },
  },
});
const { journeyStats, plannedEnd, percentage } = require("@/lib/journey");
const Journey = require("@/app/journey/page").default;
const Home = require("@/app/home/page").default;
const paint = async (Component) =>
  act(async () => {
    root.render(createElement(Component));
  });
const screen = () => document.body.textContent;
const click = async (label) =>
  act(async () => {
    const target = Array.from(document.querySelectorAll("button")).find(
      (el) => el.textContent.includes(label) || el.getAttribute("aria-label") === label,
    );
    assert.ok(target, label);
    target.click();
  });
async function run() {
  assert.equal(plannedEnd("2024-01-01"), "2024.12.30");
  assert.equal(plannedEnd(current.start), "2027.12.31");
  assert.equal(journeyStats(done).elapsed, 410);
  assert.equal(require("@/lib/readingRecords").getReadingProgress({ 1: {} }).achievementRate, 0.3);
  assert.equal(percentage(364), "99.7%");
  const stats = journeyStats({
    ...current,
    closed: done.closed,
    days: [
      [3, "2026-12-31T14:59Z"],
      [1, "2026-12-31T15:00Z"],
      [2, "2026-12-31T16:30Z"],
    ],
  });
  assert.equal(stats.longest, 2);
  assert.equal(stats.actual, 2);
  assert.equal(stats.label, "마무리");
  await paint(Home);
  assert.equal(
    document.querySelector('[data-v2-home-journey] a[href="/journey"]').textContent.trim(),
    "동행의 기록",
  );
  assert.match(screen(), /2027.01.01 ~ 2027.12.31/);
  await paint(Journey);
  assert.match(screen(), /불러오지 못했습니다/);
  await click("다시 불러오기");
  assert.doesNotMatch(screen(), /회차/);
  assert.equal(document.querySelectorAll("article").length, 2);
  params.set("period", "past");
  await paint(Journey);
  assert.match(screen(), /410일 만에 완독/);
  assert.match(screen(), /31,081절/);
  await click("성경별 진도");
  assert.match(screen(), /요한계시록/);
  await click("닫기");
  await click("발자국");
  assert.match(screen(), /나의 기도/);
  await click("닫기");
  await click("기록 관리");
  await click("이 기간의 기록 삭제");
  await click("취소");
  assert.equal(deleted, false);
  await click("기록 관리");
  await click("이 기간의 기록 삭제");
  await click("영구 삭제");
  assert.equal(deleted, true);
  assert.doesNotMatch(screen(), /2025.01.01/);
  params.set("period", "current");
  await paint(Journey);
  assert.equal(document.querySelector('button[aria-label="기록 관리"]'), null);
  await act(async () => root.unmount());
  window.close();
  console.log(
    "PASS home entry, retry, list, calendar boundaries, completion, 66 books, read-only memo, cancel and archive deletion",
  );
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
