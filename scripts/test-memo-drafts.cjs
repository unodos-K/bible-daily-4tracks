// Run with the same jsdom setup as scripts/test-reader-navigation.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { JSDOM } = require("jsdom");
const React = require("react");
const { act } = React;
const { window } = new JSDOM("<div id='root'></div>", { url: "https://example.org/memo?day=95" });
Object.assign(global, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = require("react-dom/client");

let id = "one", day = 95, reads = 0, writes = 0, saveOK = true;
let verse = { book: "여호수아", chapter: 3, verse: 1, trackType: "ot", rawText: "본문", memo: { prayer: "저장한 기도" } };
let authUser;
const mocks = {
  "next/navigation": {
    useRouter: () => router,
    useSearchParams: () => new URLSearchParams({ day: String(day) }),
  },
  "@/components/AuthProvider": { useAuth: () => ({ authUser, isAuthLoading: false }) },
  "@/lib/storage": {
    fetchOneVerseRecord: async (d, user) => {
      reads++;
      return { dayIndex: d, oneVerse: { ...verse } };
    },
    saveVerseProgress: async (user, d, base, {kind, value}) => {
      assert.equal(user, id);
      assert.equal(d, day);
      if (base.verse !== verse.verse) throw new Error("STALE_SELECTION");
      writes++;
      if (!saveOK) throw new Error("WRITE_FAILED");
      verse = { ...verse, memo: { ...verse.memo, [kind]: value }, memoUpdatedAt: String(writes) };
      return { ...verse };
    },
  },
};
const router = { back: () => assert.fail("Unexpected back") };
function compile(file) {
  const mod = { exports: {} };
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  new Function("require", "exports", outputText)((name) => mocks[name] ?? require(name), mod.exports);
  return mod.exports;
}
if (fs.existsSync("src/lib/memoDraft.ts")) mocks["@/lib/memoDraft"] = compile("src/lib/memoDraft.ts");
const Page = compile("src/app/memo/page.tsx").default;
let root;
const render = () => { authUser = { id }; return act(async () => root.render(React.createElement(Page))); };
async function reload() {
  if (root) await act(async () => root.unmount());
  root = createRoot(document.getElementById("root"));
  await render();
}
const fields = () => [...document.querySelectorAll("textarea,input")];
async function click(label) {
  const button = [...document.querySelectorAll("button")].find((b) =>
    b.textContent.startsWith(label) || b.getAttribute("aria-label") === label);
  assert.ok(button, label);
  await act(async () => button.click());
}
async function input(value, index = 0) {
  const field = fields()[index];
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value").set.call(field, value);
    field.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  assert.equal(field.value, value, "input was not applied");
}
async function run() {
  await reload();
  await click("묵상");
  const note = "작성 중인 묵상\n마지막 글자";
  await input(note);
  await act(async () => {
    document.dispatchEvent(new window.Event("visibilitychange"));
    window.dispatchEvent(new window.Event("pagehide"));
  });
  // Same identity, a new AuthUser object as on Supabase session refresh.
  await render();
  assert.equal(fields()[0].value, note, "session refresh erased input");
  assert.equal(reads, 1);
  await reload();
  assert.equal(fields()[0].value, note);
  assert.equal(writes, 0);
  id = "other"; await render(); assert.equal(fields().length, 0);
  id = "one"; day = 94; await render(); assert.equal(fields().length, 0);
  day = 95; verse.verse = 2; await render(); assert.equal(fields().length, 0);
  verse.verse = 1; await reload(); assert.equal(fields()[0].value, note);
  saveOK = false;
  await click("묵상 저장"); await reload(); assert.equal(fields()[0].value, note);
  saveOK = true;
  await click("묵상 저장"); await reload(); assert.equal(fields().length, 0);
  assert.equal(verse.memo.meditation, note);
  assert.equal(verse.memo.prayer, "저장한 기도");
  await click("기도"); await input(""); await reload(); assert.equal(fields()[0].value, "");
  await click("목록"); await click("계속 작성"); await input("미완성 기도");
  await click("목록"); await click("버리기"); await reload();
  assert.equal(fields().length, 0);
  await click("기도"); assert.equal(fields()[0].value, "저장한 기도");
  await click("목록"); await click("감사하기"); await input("오늘"); await click("감사 항목 추가");
  await input("두 번째", 1); await click("감사 항목 추가"); await reload();
  assert.deepEqual(fields().map(f => f.value), ["오늘", "두 번째", ""]);
  await click("감사하기 저장"); await click("삶에 적용하기");
  await input("실천하기"); await click("적용 완료 표시"); await click("적용 항목 추가");
  await reload(); assert.deepEqual(fields().map(f => f.value), ["실천하기", ""]);
  await click("삶에 적용하기 저장");
  assert.deepEqual(verse.memo.application, [{ text: "실천하기", checked: true }]);
  assert.equal(verse.memo.thanks, "• 오늘\n• 두 번째");
  assert.equal(window.localStorage.length, 0);
  await click("묵상"); await input("다른 구절로 바뀌기 전");
  const old = writes;
  verse.verse = 3;
  await click("묵상 저장");
  assert.equal(writes, old);
  assert.equal(fields()[0].value, "다른 구절로 바뀌기 전");
  verse.verse = 1;
  verse.memoUpdatedAt = "2030-01-01T00:00:00.000Z";
  await reload();
  assert.match(document.querySelector('[role="alert"]').textContent, /다른 곳/);
  const drafts = mocks["@/lib/memoDraft"];
  const key = drafts.draftKey(id, day, verse);
  const store = window.localStorage;
  store.setItem("unrelated", "keep");
  const pending = JSON.parse(store.getItem(key));
  store.setItem(key, JSON.stringify({ ...pending, expires: Date.now() - 1 }));
  drafts.cleanMemoDrafts();
  assert.equal(store.getItem(key), null);
  store.setItem(key, "{");
  await reload();
  assert.equal(fields().length, 0);
  await click("기도");
  const setItem = window.Storage.prototype.setItem;
  window.Storage.prototype.setItem = () => { throw new Error("quota"); };
  await input("저장 공간 부족");
  await render();
  assert.equal(fields()[0].value, "저장 공간 부족");
  assert.match(document.querySelector('[role="status"]').textContent, /사용할 수 없/);
  window.Storage.prototype.setItem = setItem;
  await input("로그아웃");
  assert.ok(store.getItem(key));
  drafts.cleanMemoDrafts(true);
  assert.equal(store.getItem(key), null);
  assert.equal(store.getItem("unrelated"), "keep");
  await act(async () => root.unmount());
  console.log("PASS session refresh, reload, account/day/verse isolation, failed save, discard, all four sections, conflict, expiry, quota, sign-out cleanup");
}
run().catch(e => { console.error(e); process.exitCode = 1; });
