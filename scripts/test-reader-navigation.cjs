// Node 22.15+ or 24+. Only jsdom is external to the project dependencies.
// npm install --prefix /tmp/reader-tools jsdom@26
// NODE_PATH=/tmp/reader-tools/node_modules node scripts/test-reader-navigation.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { registerHooks } = require('node:module');
const { fileURLToPath } = require('node:url');
const ts = require('typescript');
const React = require('react');
const { JSDOM } = require('jsdom');
const { act, createElement } = React;

const { window } = new JSDOM('<div id="root"></div>', {
  url: 'https://example.org/read?day=94&from=home#reading', pretendToBeVisual: true,
});
Object.assign(global, { window, IS_REACT_ACT_ENVIRONMENT: true });
for (const key of ['Event', 'CustomEvent', 'document', 'location', 'localStorage', 'HTMLElement', 'history', 'getComputedStyle']) {
  global[key] = window[key];
}
global.ResizeObserver = class { observe() {} disconnect() {} };
window.matchMedia = () => ({ matches: true });
window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
window.HTMLDialogElement.prototype.close = function () { this.open = false; };
document.fonts = { ready: Promise.resolve() };
const root = require('react-dom/client').createRoot(document.getElementById('root'));

// Load the reader and home hooks directly, without connecting to Supabase.
const src = path.resolve(__dirname, '../src');
registerHooks({
  resolve(id, ctx, next) {
    if (id.startsWith('@/')) id = path.resolve(src, id.slice(2));
    if (id.startsWith('.') && ctx.parentURL?.startsWith('file:')) {
      const parent = fileURLToPath(ctx.parentURL);
      if (parent.startsWith(src + path.sep)) id = path.resolve(path.dirname(parent), id);
    }
    if (id.startsWith(src + path.sep) && !path.extname(id)) {
      id += fs.existsSync(id + '.ts') ? '.ts' : '.tsx';
    }
    return next(id, ctx);
  },
  load(url, ctx, next) {
    if (!/\.tsx?$/.test(url)) return next(url, ctx);
    const fileName = fileURLToPath(url);
    const { outputText } = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
      fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021,
        esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
    });
    return { format: 'commonjs', source: outputText, shortCircuit: true };
  },
});
function mock(id, exports) {
  const filename = require.resolve(id);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
}

const auth = { authUser: { id: 'reader' }, isAuthLoading: false };
mock('next/navigation', { usePathname: () => '/read', useRouter: () => ({}) });
mock('@/components/AuthProvider', { useAuth: () => auth });
mock('@/components/ShareModal', () => null);
mock('@/components/MemoryTrainerModal', ({oneVerse, onClose}) =>
  createElement('button', {id: 'memory', onClick: onClose}, oneVerse.reference));
mock('@/components/read/ReadingCelebration.module.css', {});
const painted = [];
let drawn = 0;
const context = new Proxy({
  createRadialGradient: () => ({ addColorStop() {} }),
  createLinearGradient: () => ({ addColorStop() {} }),
  fillText: text => painted.push(text),
  fillRect(...args) { assert(args.every(Number.isFinite)); drawn++; },
  arc(...args) { assert(args.every(Number.isFinite)); drawn++; },
}, { get(target, key) { return target[key] ?? (() => {}); } });
window.HTMLCanvasElement.prototype.getContext = () => context;
window.HTMLCanvasElement.prototype.toBlob = function(callback, type) {
  assert.equal(this.width, 1080);
  assert.equal(this.height, 1350);
  callback(new Blob(['png'], {type}));
};
let shared, downloaded;
navigator.canShare = () => true;
navigator.share = async ({files}) => { shared = files[0]; };
window.HTMLAnchorElement.prototype.click = function() { downloaded = this.download; };
global.cancelAnimationFrame = () => {};
mock('@/contexts/SettingsContext', { useSettings: () => ({ fontSize: 18 }) });
mock('@/lib/social', { getVerseLikes: async () => null });
// Exercise the reader's actual compare-and-swap and completion detection with a local RPC stand-in.
mock('@/lib/supabase', { supabase: {
  from(table) {
    assert.equal(table, 'reading_records');
    let day;
    return {
      select(columns) { assert.match(columns, /completed_at/); return this; },
      eq(key,value) { if (key === 'day_index') day = value; return this; },
      async maybeSingle() {
        const r = records[day];
        return { data: r ? { one_verse: r.oneVerse ?? null, completed_at: r.completedAt } : null };
      },
    };
  },
  async rpc(name, {p_day_index:day, p_one_verse:verse, p_expected:expected}) {
    assert.equal(name,'set_one_verse_selection');
    saveCount++;
    if (failSave) return {data:false};
    const existing = records[day];
    assert.deepEqual(expected, existing?.oneVerse ?? null);
    records[day] = { dayIndex: day, completedAt: existing?.completedAt ?? finishTime,
      readDate: existing?.readDate ?? '2026-12-31', oneVerse: verse };
    return {data:true};
  },
} });
const {saveOneVerseSelection} = require('@/lib/storage');
mock('@/lib/share', {});

let startDate = require('@/lib/kst').kstIsoDate(Date.now() - 128 * 86400000);
const oneVerse = { book: '시편', chapter: 46, verse: 2, trackType: '시편', reference: '시편 46:2' };
const records = { 94: { dayIndex: 94, readDate: '2026-12-30', completedAt: '2026-12-30T00:00:00Z', oneVerse } };
const marks = new Map([[94, [oneVerse]]]);
let finishMark;
let markWrites = 0;
let saveCount = 0, failSave = false, failRefresh = false;
let finishTime = '2026-12-31T00:00:00Z';
mock('@/lib/storage', {
  fetchReadingSettings: async () => ({ startDate, hasStarted: true }),
  fetchReadRecords: async () => {
    if (failRefresh) throw new Error('offline');
    return { ...records };
  },
  saveOneVerseSelection,
  fetchReadingSnapshot: async () => {
    if (failRefresh) throw new Error("offline");
    return { records, oneVerseRecords: records };
  },
  fetchOneVerseRecord: async day => records[day],
  fetchOneVerseCandidates: async day => marks.get(day) ?? [],
  removeOneVerseCandidate: async day => marks.delete(day),
  saveOneVerseCandidate: (day, verse) => new Promise(resolve => {
    markWrites++;
    finishMark = () => { marks.set(day, [verse]); resolve(true); };
  }),
});

const Reader = require('@/app/read/page').default;
const { useHomeDashboard } = require('@/hooks/useHomeDashboard');
let resume;
let dashboard;
function Home() { dashboard = useHomeDashboard(); resume = dashboard.lastReadingDay; return null; }
const render = component => act(async () => root.render(component ? createElement(component) : null));
const find = selector => document.querySelector(selector);
const click = element => act(async () => element.click());
const show = () => click(find('[aria-controls="day-selector-sheet"]'));
const dayButton = n => Array.from(document.querySelectorAll('#day-selector-sheet button'))
  .find(button => new RegExp('^Day ' + n + '(?![0-9])').test(button.textContent));
const filters = () => Array.from(document.querySelectorAll('#day-selector-sheet button[aria-pressed]'));
const dayRows = () => Array.from(document.querySelectorAll('#day-selector-sheet button[aria-label^="Day "][aria-label*=","]'));
const choose = async n => { await show(); await click(dayButton(n)); };
const current = () => find('header h1').textContent;

async function test() {
  localStorage.setItem('reading-progress:reader:last-day', '95');
  failRefresh = true;
  await render(Home);
  assert(dashboard.failed && !dashboard.isLoading);
  failRefresh = false;
  await act(async () => dashboard.reload());
  assert.equal(resume, 95);
  failRefresh = true;
  await act(async () => window.dispatchEvent(new Event('records_updated')));
  assert(dashboard.failed && dashboard.hasSnapshot && resume === 95);
  await render(Reader);
  assert.match(find('[role=alert]').textContent, /다시 시도/);
  failRefresh = false;
  await click(find('[role=alert] button'));
  assert.equal(current(), 'Day 94');
  await render(Reader);
  await choose(94);
  assert(find('#one-verse-target'), 'reselecting the same day preserves the verse');
  const target = find('#one-verse-target');
  assert.equal(target.dataset.oneVerseMarked, 'true');
  assert(target.classList.contains('bg-verse'));
  assert(target.classList.contains('text-verse-ink'));
  assert(!target.querySelector('.bg-mark'), 'One Verse hides the Mark background');
  const jumps = [];
  find('#bible-content-scroll').scrollTo = options => jumps.push(options.top);
  target.getBoundingClientRect = () => ({ top: 620, height: 100 });
  await click(find('[aria-label="오늘의 One Verse로 이동"]'));
  await click(find('[aria-label^="다음 Mark"]'));
  assert.deepEqual(jumps, [620, 620], 'both buttons still navigate to the same verse');
  assert.match(find('[role=status]').textContent, /Mark 1\/1 · 시편 46편 2절/);
  await click(target.querySelector('button[aria-expanded]'));
  assert.match(target.textContent, /지정 해제Mark 해제/);
  assert.match(target.textContent, /마음새김발자국나눔/);
  assert(!find('[aria-label^="10일"]'));
  await click(target.querySelector('button[aria-pressed="true"]'));
  assert(!target.hasAttribute('data-one-verse-marked'));
  assert.equal(target.querySelector('button[aria-expanded]').getAttribute('aria-expanded'), 'false');
  assert(find('[aria-label="오늘의 One Verse로 이동"]'));
  assert(find('[aria-label^="Mark 0개"]'));

  await show();
  assert(find('#day-selector-sheet').open);
  assert.doesNotMatch(find('#day-selector-sheet').textContent, /오늘의 목표|마지막으로 읽은|번호로 이동|현재/);
  assert.equal(dayRows().length, 129);
  assert(!dayButton(130), 'future days are hidden');
  assert.equal(dayButton(94).getAttribute('aria-current'), 'step');
  assert.match(dayButton(94).getAttribute('aria-label'), /, 완료$/);
  assert.match(dayButton(95).getAttribute('aria-label'), /, 미완료$/);
  assert.equal(dayButton(94).querySelector('.grid-cols-2').children.length, 4);
  assert.match(dayButton(94).textContent, /37–62/);
  assert.equal(filters()[1].querySelector('span').textContent, '128');
  await click(filters()[1]);
  assert.equal(dayRows().length, 128);
  assert(!dayButton(94));
  assert(dayButton(95) && dayButton(129), 'unfinished days include today');
  await click(filters()[0]);
  assert.equal(dayButton(94).getAttribute('aria-current'), 'step');
  await click(dayButton(129));
  assert.equal(current(), 'Day 129');
  assert(find('[aria-label="1일 다음으로 이동"]').disabled);
  const emptyMark = find('[aria-label^="Mark 0개"]');
  assert.equal(emptyMark.textContent, '0');
  await click(emptyMark);
  assert.match(find('[role=status]').textContent, /Mark를 선택/);
  await click(find('[aria-label^="One Verse 미지정"]'));
  assert.match(find('[role=status]').textContent, /One Verse를 지정/);
  assert.equal(location.search + location.hash, '?day=129&from=home#reading');
  await show();
  await click(filters()[1]);
  assert.equal(dayButton(129).getAttribute('aria-current'), 'step');
  await click(dayButton(resume));
  assert(!find('#day-selector-sheet'));
  assert.equal(current(), 'Day ' + resume);
  const row = find('[data-reader-verse]');
  await click(row.querySelector('button'));
  const mark = Array.from(row.querySelectorAll('button')).find(b => b.textContent === 'Mark');
  await click(mark);
  await click(mark);
  assert.equal(markWrites, 1);
  await click(find('[aria-label="1일 다음으로 이동"]'));
  await act(async () => finishMark());
  assert.equal(current(), 'Day 96');
  assert(!find('[aria-label^="다음 Mark"]'), 'late Mark must not appear on another day');
  assert(!find('[data-one-verse-marked]'));
  await render(null);
  await render(Reader);
  assert.equal(current(), 'Day 96', 'reload should keep the displayed day');
  await click(find('[aria-label="1일 이전으로 이동"]'));
  assert.equal(find('[aria-label^="다음 Mark"]').textContent, '1');
  assert(find('[data-one-verse-marked]'));

  await render(null);
  localStorage.clear();
  records[42] = { dayIndex: 42, completedAt: '2026-12-31T00:00:00Z', readDate: '2026-12-31' };
  await render(Home);
  assert.equal(resume, 42, 'latest completion wins over highest day number');
  window.history.replaceState(null, '', '/read');
  await render(Reader);
  assert.equal(current(), 'Day ' + resume);
  await show();
  assert.equal(filters()[0].getAttribute('aria-pressed'), 'true');
  await click(filters()[1]);
  assert(!dayButton(42), 'completion without a One Verse still counts');
  await click(find('[aria-label="Day 선택 닫기"]'));
  assert.equal(current(), 'Day 42');
  await choose(1);
  assert(find('[aria-label="1일 이전으로 이동"]').disabled);
  await render(null);
  for (let day = 1; day <= 129; day++) {
    records[day] = { dayIndex: day, completedAt: '2026-12-30T00:00:00Z', readDate: '2026-12-30' };
  }
  await render(Reader);
  await show();
  assert.equal(filters()[1].querySelector('span').textContent, '0');
  await click(filters()[1]);
  assert.equal(dayRows().length, 0);
  assert.match(find('#day-selector-sheet [role=status]').textContent, /모두 읽었어요/);
  await click(filters()[0]);
  assert.equal(dayRows().length, 129);
  await click(find('#day-selector-sheet'));
  assert(!find('#day-selector-sheet'));
  await render(null);
  await testCelebration();
  console.log('Reader navigation, Day filters, completion, resume and delayed Mark checks passed.');
}
async function testCelebration() {
  const { createCelebrationArt, playCelebration } = require('@/components/read/celebrationArt');
  const { createConfetti } = require('@/components/read/celebrationConfetti');
  for (const [width,height] of [[320,568],[390,844],[844,390],[1280,900]]) {
    const pad = Math.max(14,(width-404)/2);
    const top = Math.max(12,(height-540)/2);
    const bounds = { left:pad, right:width-pad, top, bottom:height-top, artTop:top+48, artBottom:top+220 };
    for (let level=1; level<=4; level++) {
      const art = createCelebrationArt(context, level);
      assert.equal(art.duration, [1500,2500,3500,5000][level-1]);
      let outside = 0;
      const skyContext = Object.create(context);
      skyContext.translate = (x,y) => {
        assert(Number.isFinite(x) && Number.isFinite(y));
        if (x>=0 && y>=0 && x<width && y<height &&
          (x<pad || x>width-pad || y<top || y>height-top)) outside++;
      };
      const display = createConfetti(skyContext, level, art.duration);
      drawn = 0;
      for(let ms=0; ms<=art.duration; ms+=50) {
        art.draw(ms,320,245,65);
        display(ms,width,height,bounds);
      }
      assert(drawn>0 && outside>0, 'particles must cross the panel edge at level '+level);
    }
  }
  const panel = document.createElement('div');
  const artCanvas = document.createElement('canvas');
  const skyCanvas = document.createElement('canvas');
  Object.defineProperties(skyCanvas,{clientWidth:{value:390}, clientHeight:{value:844}});
  let pending = false;
  global.requestAnimationFrame = () => { pending = true; return 1; };
  global.cancelAnimationFrame = () => { pending = false; };
  const reduced = playCelebration(artCanvas,skyCanvas,panel,1);
  assert(!pending && skyCanvas.width===0,'reduced motion skips the overlay and timers');
  reduced();
  window.matchMedia = () => ({ matches:false });
  const cleanup = playCelebration(artCanvas,skyCanvas,panel,4);
  assert(pending && skyCanvas.width>0);
  cleanup();
  assert(!pending, 'closing immediately stops the animation');
  window.matchMedia = () => ({ matches:true });
  delete global.requestAnimationFrame;
  const modal = () => find('dialog[data-level]');
  const button = name => Array.from(document.querySelectorAll('button')).find(b => b.textContent === name);
  const openVerse = () => click(find('[data-reader-verse] button[aria-expanded]'));
  async function select(day) {
    await choose(day);
    await openVerse();
    await click(button('One Verse 지정'));
  }
  for (const key of Object.keys(records)) delete records[key];
  startDate = "2026-01-01";
  await render(Reader);
  failSave = true;
  await select(1);
  assert(!modal());
  assert.match(find('[role=status]').textContent, /저장하지 못했/);
  failSave = false;
  const save = button('One Verse 지정');
  await act(async () => { save.click(); save.click(); });
  assert.equal(saveCount, 2, 'one failed request and one successful save');
  assert.equal(modal().dataset.level, '1');
  assert.equal(document.querySelectorAll('dialog[open]').length, 1);
  assert(document.body.classList.contains('modal-open'));
  await click(button('이 말씀 마음새김 하기'));
  assert(!modal());
  assert.equal(find('#memory').textContent, records[1].oneVerse.reference);
  await click(find('#memory'));
  assert(!document.body.classList.contains('modal-open'));
  await openVerse();
  const original = {...records[1]};
  await click(button('지정 해제'));
  await click(button('다시 선택하기'));
  assert(!modal() && !records[1].oneVerse);
  assert.equal(records[1].completedAt, original.completedAt);
  await render(null);
  await render(Reader);
  await select(1);
  assert.equal(modal().dataset.level, '1');
  assert.equal(modal().dataset.kind, 'reselected');
  assert.match(modal().textContent,/다시 지정했어요/);
  assert.equal(records[1].completedAt, original.completedAt);
  assert.equal(records[1].readDate, original.readDate);
  await click(button('닫기'));
  await click(document.querySelectorAll('[data-reader-verse] button[aria-expanded]')[1]);
  await click(button('One Verse 변경'));
  await click(button('변경하기'));
  assert(!modal(), 'direct replacements must not trigger a completion');
  assert.equal(records[1].completedAt, original.completedAt);
  assert.notEqual(records[1].oneVerse.verse, original.oneVerse.verse);
  finishTime = '2027-01-01T00:00:00Z';
  await select(2);
  await click(find('[aria-label="통독 축하 닫기"]'));
  assert(!modal());
  finishTime = '2027-01-02T00:00:00Z';
  await select(3);
  assert.equal(modal().dataset.level, '2');
  await click(button('닫기'));
  assert(!modal());
  await select(4);
  await click(modal());
  assert(!modal());
  await select(5);
  await act(async () => modal().dispatchEvent(new Event('cancel', {cancelable:true})));
  assert(!modal());
  for (let n=6; n<25; n++) records[n] = { dayIndex:n, completedAt:finishTime };
  await select(25);
  assert.equal(modal().dataset.level, '3');
  assert.match(modal().textContent, /창세기를 완독/);
  function touch(type,x,y) {
    const e = new Event(type, {bubbles:true});
    e.touches = e.changedTouches = [{clientX:x, clientY:y}];
    modal().querySelector('h2').dispatchEvent(e);
  }
  await act(async () => { touch('touchstart',20,50); touch('touchend',180,130); });
  assert(modal(), 'horizontal movement does not dismiss');
  await act(async () => { touch('touchstart',20,50); touch('touchend',25,170); });
  assert(!modal());
  failRefresh = true;
  await select(26);
  assert(!modal());
  assert.match(find('[role=status]').textContent, /Day 26 통독 완료/);
  failRefresh = false;
  for (let n=27; n<=365; n++) if(n!==95) records[n] = {dayIndex:n,completedAt:finishTime};
  finishTime='2027-02-03T15:01:00Z';
  await select(95);
  assert.equal(modal().dataset.level, '4', 'the final missing Day need not be Day 365');
  assert(!button('이 말씀 마음새김 하기'));
  assert(modal().textContent.includes('시작일 ' + startDate.replaceAll('-', '.')));
  assert.match(modal().textContent, /완독일 2027.02.04/);
  assert.match(modal().textContent, /수집한 One Verse 8개/);
  assert(painted.some(s => s.includes('2027.02.04')));
  assert(painted.some(s => s.includes('8개')));
  assert(!painted.some(s => s.includes(records[95].oneVerse.displayText)));
  // Do not leave the browser object URL cleanup timer alive in Node.
  const timer = global.setTimeout;
  global.setTimeout = (cb,ms,...rest) => ms === 60000 ? timer(cb,ms,...rest).unref() : timer(cb,ms,...rest);
  try { await click(button('기념 카드 저장')); } finally { global.setTimeout=timer; }
  assert.equal(downloaded, 'OneVerse-2027-02-04.png');
  await click(button('공유'));
  assert.equal(shared.name,downloaded);
  assert.equal(shared.type,'image/png');
  await click(button('닫기'));
  await render(null);
  await render(Reader);
  assert(!modal(), 'reload never replays a celebration');
  console.log('PASS full-screen fireworks, reselect after reload, direct change, dismissals, trainer handoff, save failure, catch-up finish, card and share mocks');
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  await act(async () => root.unmount());
  window.close();
});
