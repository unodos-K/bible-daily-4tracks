// Same jsdom setup as scripts/test-reader-navigation.cjs. All network and account data are fixtures.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");
const { act, createElement: h } = React;
const { JSDOM } = require("jsdom");
const { window } = new JSDOM("<div id='root'></div>", { url: "https://example.org/friends" });
Object.assign(global, {
  window,
  document: window.document,
  CustomEvent: window.CustomEvent,
  IS_REACT_ACT_ENVIRONMENT: true,
});
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const { createRoot } = require("react-dom/client");
const { createClient } = require("@supabase/supabase-js");
const profile = (id) => ({ id, name: "친구" + id, avatar_url: "" });
let friends = ["a", "b", "c"].map(profile);
let viewer = profile("me");
const rows = Array.from({ length: 11 }, (_, i) => ({
  user_id: i === 1 ? "b" : "a",
  day_index: 95 - i,
  completed_at: "2026-12-31T10:01:01.000123+00:00",
  read_date: "2026-12-31",
  displayText: i === 0 ? "긴 구절 ".repeat(30) + "마지막 글자" : "",
  rawText: "말씀 " + i,
  reference: "시편 " + (95 - i) + "편 1절",
}));
const requests = [];
let failFeed = false;
const supabase = createClient("https://example.org", "mock", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: {
    fetch: async (url, init) => {
      const { pathname, searchParams: q } = new URL(url);
      requests.push(q);
      if (failFeed) return Response.json({ message: "offline" }, { status: 400 });
      if (pathname.endsWith("one_verse_likes"))
        return Response.json([
          { author_id: "a", day_index: 95, liker_id: "other", profiles: { nickname: "방문자" } },
          { author_id: "b", day_index: 94, liker_id: "me", profiles: null },
        ]);
      assert(pathname.endsWith("/rpc/friend_one_verses"), "friends must never request private rows");
      q.set("authors", JSON.parse(init.body).p_authors.join(","));
      if (q.get("limit") === "365") return Response.json([]);
      return Response.json(q.has("or") ? rows.slice(10) : rows);
    },
  },
});
let searchCount = 0,
  likes = 0,
  success = true,
  pending = true;
let params = new URLSearchParams();
const root = createRoot(document.getElementById("root"));
const router = {
  replace: (url) => {
    params = new URL(url, window.location.origin).searchParams;
    render();
  },
};
const mocks = {
  "./supabase": { supabase },
  "./storage": {},
  "next/link": { __esModule: true, default: "a" },
  "next/navigation": { useRouter: () => router, useSearchParams: () => params },
  "@/components/notifications/NotificationBell": {
    __esModule: true,
    default: () => h("button", null, "알림"),
  },
  "@/components/AvatarImage": { __esModule: true, default: () => null },
  "@/components/AuthProvider": { useAuth: () => ({ authUser: viewer, isAuthLoading: false }) },
};
function compile(file) {
  const mod = { exports: {} };
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });
  new Function("require", "exports", outputText)((name) => {
    if (!name.startsWith("@/") || mocks[name]) return mocks[name] ?? require(name);
    const path = "src/" + name.slice(2);
    return (mocks[name] = compile(path + (fs.existsSync(path + ".tsx") ? ".tsx" : ".ts")));
  }, mod.exports);
  return mod.exports;
}
mocks["./LikeButton"] = compile("src/components/friends/LikeButton.tsx");
mocks["@/lib/social"] = {
  ...compile("src/lib/social.ts"),
  getFriendsList: async () => friends,
  getPendingRequests: async () => (pending ? [{ id: "d", profile: profile("d") }] : []),
  getSentRequests: async () => [],
  searchUsersByNickname: async () => {
    searchCount++;
    return [profile("e")];
  },
  sendFriendRequest: async () => true,
  respondToFriendRequest: async (id, accept) => {
    pending = false;
    if (accept) friends = [...friends, profile(id)];
    return true;
  },
  toggleLike: async () => {
    likes++;
    return success;
  },
};
const Page = compile("src/app/friends/page.tsx").default;
function render() {
  root.render(h(Page));
}
const all = (s) => Array.from(document.querySelectorAll(s));
const find = (label) =>
  all("button").find((b) => (b.getAttribute("aria-label") || b.textContent.trim()).startsWith(label));
const click = async (label) => {
  const button = find(label);
  assert.ok(button, label);
  await act(async () => button.click());
};
const paint = () => act(async () => render());
async function run() {
  await paint();
  assert.equal(all("blockquote").length, 10);
  assert.match(all("blockquote")[0].textContent, /마지막 글자/);
  assert.match(all("blockquote")[1].textContent, /말씀 1/);
  assert.equal(requests[0].get("authors"), "a,b,c");
  assert.equal(requests[0].get("order"), "completed_at.desc,user_id.desc,day_index.desc");
  assert.equal(requests[0].get("select"), "user_id,day_index,read_date,completed_at,reference,displayText,rawText");
  assert.doesNotMatch(requests[0].get("select"), /memo|,one_verse(,|$)/);
  assert.equal(searchCount, 0);
  assert.equal(all("article a")[0].getAttribute("href"), "/friend/a");
  assert.ok(find("아멘 취소, 현재 1명"));
  await click("아멘 보내기, 현재 1명");
  assert.ok(find("아멘 취소, 현재 2명"));
  success = false;
  await click("아멘 취소, 현재 2명");
  assert.ok(find("아멘 취소, 현재 2명"));
  assert.equal(likes, 2);
  assert.match(document.querySelector("[role=alert]").textContent, /아멘/);
  failFeed = true;
  await click("이전 말씀 보기");
  assert.equal(all("blockquote").length, 10);
  failFeed = false;
  await click("이전 말씀 다시 불러오기");
  assert.match(requests[3].get("or"), /user_id.eq.a,day_index.lt.86/);
  assert.equal(all("blockquote").length, 11);
  assert.ok(!find("이전 말씀 보기"));
  await click("내 친구");
  assert.equal(all("li").length, 3);
  assert.match(all("li")[0].textContent, /시편 95편/);
  assert.match(all("li")[2].textContent, /공개된 One Verse가 없습니다/);
  await click("친구 추가 및 받은 요청");
  assert.ok(document.querySelector("dialog").open);
  const input = document.querySelector("input");
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, "닉네임");
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  await click("친구 검색");
  assert.equal(searchCount, 1);
  assert.match(document.querySelector("dialog").textContent, /친구e/);
  await click("친구 추가 닫기");
  assert.equal(all("li").length, 3);
  params = new URLSearchParams("tab=requests");
  await paint();
  await click("수락");
  assert.equal(all("li").length, 4);
  assert.equal(all("dialog").length, 0);
  await click("말씀 피드");
  assert.equal(all("blockquote").length, 10);
  viewer = profile("someone");
  friends = [];
  await paint();
  assert.equal(all("blockquote").length, 0);
  assert.match(document.body.textContent, /친구를 추가하면/);
  await act(async () => root.unmount());
  console.log(
    "PASS feed ordering, cursor, field selection, full text, likes and rollback, pagination retry, list, add, search, request deep link, account switch",
  );
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
