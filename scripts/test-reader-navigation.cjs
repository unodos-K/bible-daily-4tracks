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
for (const key of ['Event', 'document', 'location', 'localStorage', 'HTMLElement', 'history', 'getComputedStyle']) {
  global[key] = window[key];
}
global.ResizeObserver = class { observe() {} disconnect() {} };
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
mock('@/components/MemoryTrainerModal', () => null);
mock('@/contexts/SettingsContext', { useSettings: () => ({ fontSize: 18 }) });
mock('@/lib/social', { getVerseLikes: async () => null });
mock('@/lib/supabase', {});
mock('@/lib/share', {});

const start = new Date();
start.setDate(start.getDate() - 128);
const startDate = [start.getFullYear(), start.getMonth() + 1, start.getDate()].join('-');
const oneVerse = { book: '시편', chapter: 46, verse: 2, trackType: '시편', reference: '시편 46:2' };
const records = { 94: { dayIndex: 94, readDate: '2026-12-30', completedAt: '2026-12-30T00:00:00Z', oneVerse } };
const marks = new Map();
let finishMark;
let markWrites = 0;
mock('@/lib/storage', {
  fetchReadingSettings: async () => ({ startDate, hasStarted: true }),
  fetchReadRecords: async () => records,
  fetchOneVerseRecords: async () => records,
  fetchOneVerseRecord: async day => records[day],
  fetchOneVerseCandidates: async day => marks.get(day) ?? [],
  saveOneVerseCandidate: (day, verse) => new Promise(resolve => {
    markWrites++;
    finishMark = () => { marks.set(day, [verse]); resolve(true); };
  }),
});

const Reader = require('@/app/read/page').default;
const { useHomeDashboard } = require('@/hooks/useHomeDashboard');
let resume;
function Home() { resume = useHomeDashboard().lastReadingDay; return null; }
const render = component => act(async () => root.render(component ? createElement(component) : null));
const find = selector => document.querySelector(selector);
const click = element => act(async () => element.click());
const show = () => click(find('[aria-controls="day-selector-sheet"]'));
const dayButton = n => Array.from(document.querySelectorAll('#day-selector-sheet button'))
  .find(button => new RegExp('^Day ' + n + '(?![0-9])').test(button.textContent));
const choose = async n => { await show(); await click(dayButton(n)); };
const current = () => find('header h1').textContent;

async function test() {
  localStorage.setItem('reading-progress:reader:last-day', '95');
  await render(Home);
  assert.equal(resume, 95);
  await render(Reader);
  await choose(94);
  assert(find('#one-verse-target'), 'reselecting the same day preserves the verse');
  assert(find('[aria-label="오늘의 One Verse로 이동"]'));

  await show();
  assert(!dayButton(129).classList.contains('opacity-40'));
  assert(dayButton(130).classList.contains('opacity-40'));
  await click(dayButton(129));
  assert.equal(current(), 'Day 129');
  await choose(150);
  assert.match(find('[role=status]').textContent, /21일 뒤/);
  assert.equal(current(), 'Day 129');
  assert.equal(location.search + location.hash, '?day=129&from=home#reading');

  await show();
  await click(find('#day-selector-sheet button'));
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
  console.log('Reader navigation, completion, resume and delayed Mark checks passed.');
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  await act(async () => root.unmount());
  window.close();
});
