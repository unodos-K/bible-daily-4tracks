// Node 22.15+ and jsdom, like test-reader-navigation.cjs. No network or real microphone.
const assert = require('node:assert/strict');
const blockNetwork = () => assert.fail('Unexpected network call');
global.fetch = blockNetwork;
require('node:http').request = require('node:https').request = blockNetwork;
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { act } = React;
const { window } = new (require('jsdom').JSDOM)('<div id="root"></div>', { url: 'https://example.org', pretendToBeVisual: true });
Object.assign(global, { window, document: window.document, CustomEvent: window.CustomEvent,
  IS_REACT_ACT_ENVIRONMENT: true, Audio: class { pause() {} } });
window.speechSynthesis = { getVoices: () => [], cancel() {} };
let mic, updates = 0, effects = 0, closed = 0, attempt = 0;
window.SpeechRecognition = class {
  start() { mic = this; }
  stop() {}
  abort() { this.aborted = true; }
};
window.addEventListener('records_updated', () => updates++);
global.requestAnimationFrame = () => 1; // Never tick. Saves must not depend on animation.
global.cancelAnimationFrame = () => {};
const requests = [], saved = [];
const supabase = {
  rpc(name, args) {
    assert.equal(name, 'save_one_verse_progress');
    return { abortSignal: () => new Promise(resolve => requests.push({ args, resolve })) };
  },
};
let version = 'classic';
const mocks = {
  '@/contexts/UIVersionContext': { useUIVersion: () => ({ version }) },
  'canvas-confetti': () => effects++,
  'src/lib/supabase.ts': { supabase },
  '@/lib/chunkedBibleText': { loadChunkedBibleText: async () => ({}) },
  '@/contexts/SettingsContext': { useSettings() {
    const [autoPlayBgm, setAutoPlayBgm] = React.useState(false);
    return { autoPlayBgm, setAutoPlayBgm };
  } },
};
function load(id, parent = 'src') {
  if (mocks[id]) return mocks[id];
  if (!id.startsWith('.') && !id.startsWith('@/')) {
    assert.ok(['react','react-dom','react/jsx-runtime','lucide-react'].includes(id), 'Unexpected import: ' + id);
    return require(id);
  }
  const base = id.startsWith('@/') ? 'src/' + id.slice(2) : path.join(parent,id);
  const file = fs.existsSync(base+'.ts') ? base+'.ts' : base+'.tsx';
  if (mocks[file]) return mocks[file];
  const {outputText} = ts.transpileModule(fs.readFileSync(file,'utf8'), {
    fileName:file, compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022,
      jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true}
  });
  const exports = {};
  new Function('require','exports',outputText)(child => load(child,path.dirname(file)),exports);
  return mocks[file] = exports;
}
const Trainer = load('@/components/MemoryTrainerModal').default;
const root = require('react-dom/client').createRoot(document.getElementById('root'));
const verse = { selectionId:'original', book:'시편', chapter:46, verse:2, reference:'시편 46:2',
  trackType:'시편', displayText:'테스트', rawText:'테스트', chunks:['테스트'], memo:'old' };
const render = (v=verse) => act(async () => root.render(React.createElement(Trainer,{
  key:attempt, userId:'owner',dayIndex:95,oneVerse:v,onSaved:x=>saved.push(x),onClose:()=>closed++
})));
const button = label => {
  const node = [...document.querySelectorAll('button')].find(b=>b.textContent.trim()===label);
  assert.ok(node, label);
  return node;
};
const click = label => act(async()=>button(label).click());
const result = () => document.querySelector('[data-v2-memory-result]')?.textContent;
const reply = response => act(async()=>requests.at(-1).resolve(response));
const voice = instance => instance.onresult({results:[[{transcript:'테스트'}]]});
async function run() {
  await render();
  await click('바로 도전하기');
  await click('쓰기 도전');
  const field=document.querySelector('textarea');
  await act(async()=>{
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(field,'테스트');
    field.dispatchEvent(new window.Event('input',{bubbles:true}));
  });
  await render({...verse,selectionId:'different'});
  await act(async()=>{const b=button('채점하기'); b.click(); b.click();});
  assert.equal(requests.length,1);
  assert.equal(requests[0].args.p_target.selectionId,'original');
  assert.equal(requests[0].args.p_value,'writing');
  assert.ok(!JSON.stringify(requests[0].args).includes('old'));
  assert.match(result(),/저장하고/);
  assert.equal(effects+updates+saved.length+closed,0);
  await reply({error:{message:'offline'}});
  assert.match(result(),/다시 저장/);
  await click('다시 저장');
  await reply({data:null,error:null});
  assert.match(result(),/다시 저장/);
  assert.equal(effects+updates+saved.length+closed,0);
  await click('다시 저장');
  assert.deepEqual(requests[2].args,requests[0].args);
  const data={...verse,memo:'new',isMemorized:true,memorizedAt:'2027-01-01T00:00:00Z',memorizedMethods:['writing']};
  delete data.selectionId;
  await reply({data});
  assert.match(result(),/완료/);
  assert.equal(saved[0].memo,'new');
  assert.equal(saved[0].selectionId,'original');
  assert.equal(updates,1);
  assert.ok(effects>0);
  await click('확인');
  assert.equal(closed,1);
  assert.equal(requests.length,3);
  attempt++;
  await render();
  await click('바로 도전하기');
  await click('음성 도전');
  const old=mic;
  await click('처음부터');
  assert.ok(old.aborted);
  await act(async()=>voice(old));
  assert.equal(requests.length,3);
  await click('바로 도전하기');
  await click('음성 도전');
  const stopped=mic;
  await click('취소');
  assert.ok(stopped.aborted);
  await click('쓰기 도전');
  await act(async()=>voice(stopped));
  assert.equal(requests.length,3);
  await click('음성 도전');
  await act(async()=>{voice(mic);voice(mic);});
  assert.equal(requests.length,4);
  assert.equal(requests[3].args.p_value,'voice');
  await reply({error:{message:'STALE_SELECTION'}});
  assert.match(result(),/바뀌었어요/);
  assert.doesNotMatch(result(),/다시 저장/);
  assert.equal(updates,1);
  attempt++;
  await render();
  await click('바로 도전하기');
  await click('음성 도전');
  await act(async()=>voice(mic));
  await reply({data:{...data,memorizedMethods:['voice']}});
  assert.equal(saved.length,2);
  assert.equal(updates,2);
  assert.match(result(),/완료/);
  const psalm=require('../src/data/chunked_text.json')['시편'][46][2];
  const whole=psalm.replace(/\s*\/\s*/g,' '), last=psalm.split('/').at(-1).trim();
  const reversed=whole.replace('두려워하지 않는다','두려워한다');
  async function fresh() {
    attempt++;
    await render({...verse,rawText:psalm,displayText:whole,chunks:psalm.split('/')});
    await click('바로 도전하기');
  }
  async function write(text) {
    await act(async()=>{
      const area=document.querySelector('textarea');
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(area,text);
      area.dispatchEvent(new window.Event('input',{bubbles:true}));
    });
    await click('채점하기');
  }
  async function say(transcript) {
    await click('음성 도전');
    await act(async()=>mic.onresult({results:[[{transcript}]]}));
    if (document.querySelector('[data-v2-memory-recording]')) {
      await click('다 말했어요');
      await act(async()=>mic.onend());
    }
  }
  await fresh();
  const altStart=requests.length;
  const spoken=whole.replace('바다 속으로','바닷속으로');
  await click('쓰기 도전');
  await write(spoken);
  assert.equal(requests.length,altStart,'voice aliases never apply to writing');
  await say(spoken.replace('바닷속으로','바닷속에'));
  assert.equal(requests.length,altStart,'particle changes must not save');
  await click('음성 도전');
  assert.equal(mic.maxAlternatives,3);
  const alternatives=mic;
  await act(async()=>{
    const results = [{0:{transcript:reversed},1:{transcript:spoken},length:2}];
    alternatives.onresult({results});
    alternatives.onresult({results});
  });
  assert.equal(requests.length,altStart+1,'exactly one save for the matching alternative');
  assert.equal(requests.at(-1).args.p_value,'voice');
  await reply({data:{...data,memorizedMethods:['voice']}});
  await fresh();
  await click('정답 확인');
  await say(spoken);
  assert.equal(requests.length,altStart+1,'accepted voice variants cannot bypass practice');
  await click('오늘은 여기까지');
  await fresh();
  const initial=requests.length;
  await say(reversed);
  assert.match(document.body.textContent,/6번째/);
  await click('한 마디 더 연습하기');
  assert.ok(document.body.textContent.includes(last), "show only the requested practice phrase");
  await say(last);
  assert.equal(requests.length,initial,'partial success is practice only');
  await click('전체 암송 도전하기');
  assert.ok(!document.body.textContent.includes(last), 'hide the target on a fresh challenge');
  await click('쓰기 도전');
  assert.equal(document.querySelector('textarea').value,'');
  await write(whole.replace(/[ .,]/g,''));
  assert.equal(requests.length,initial+1);
  await reply({data});
  await fresh();
  await click('쓰기 도전');
  await write(reversed);
  assert.equal(document.querySelector('textarea').value,reversed);
  await click('채점하기');
  await click('첫 글자 힌트 보기');
  await write(whole);
  assert.equal(requests.length,initial+1,'hint does not award completion');
  await click('오늘은 여기까지');
  await fresh();
  await click('정답 확인');
  await click('쓰기 도전');
  await click('정답 가리기');
  await write(whole);
  assert.equal(requests.length,initial+1,'hiding a revealed answer cannot bypass practice');
  await click('전체 암송 도전하기');
  assert.ok(!document.body.textContent.includes(last), 'hide the target on a fresh challenge');
  await say(whole);
  assert.equal(requests.length,initial+2);
  await reply({data:{...data,memorizedMethods:['voice']}});
  await fresh();
  await click('쓰기 도전');
  await write(reversed);
  await click('한 마디 더 연습하기');
  await click('쓰기 도전');
  await write(last);
  assert.equal(requests.length,initial+2);
  await click('전체 암송 도전하기');
  assert.ok(!document.body.textContent.includes(last), 'hide the target on a fresh challenge');
  await say(whole);
  assert.equal(requests.length,initial+3);
  await reply({data:{...data,memorizedMethods:['voice']}});
  console.log('PASS full recall after voice/writing drills, assisted answers, fresh attempt and no partial saves.');
  const segment = (transcript, isFinal=true) => Object.assign([{transcript}], { isFinal });
  const first = '땅이 흔들리고';
  const rest = whole.slice(first.length).trim();
  assert.ok(rest.startsWith('산이'));
  const part = segment(first);
  const submitVoice = async () => reply({data:{...data,memorizedMethods:['voice']}});
  const count = requests.length;
  await fresh();
  await click('음성 도전');
  const speaking = mic;
  assert.ok(speaking.continuous && speaking.interimResults);
  await act(async()=>speaking.onresult({results:[segment(whole,false)]}));
  assert.equal(requests.length,count,'interim text must never be saved');
  await act(async()=>speaking.onresult({results:[part]}));
  assert.ok(button('다 말했어요'));
  assert.equal(requests.length,count);
  assert.doesNotMatch(document.body.textContent,/이렇게 들렸어요/);
  await act(async()=>speaking.onresult({results:[part,segment('산이',false)]}));
  assert.match(document.body.textContent,/땅이 흔들리고 산이/);
  await act(async()=>speaking.onresult({results:[part,segment(rest)]}));
  assert.equal(requests.length,count+1,'cumulative results must not duplicate words');
  assert.ok(speaking.aborted);
  await submitVoice();

  await fresh();
  await click('음성 도전');
  const broken = mic;
  await act(async()=>{broken.onresult({results:[part]});broken.onend()});
  const continued = mic;
  assert.notEqual(broken,continued);
  await act(async()=>broken.onresult({results:[segment(whole)]}));
  assert.equal(requests.length,count+1,'late final from previous mic ignored');
  await act(async()=>continued.onend());
  assert.ok(button('이어서 말하기'));
  assert.equal(mic,continued,'no repeated silent restarts');
  assert.match(document.body.textContent,/땅이 흔들리고/);
  await click('이어서 말하기');
  await click('다 말했어요');
  await act(async()=>{mic.onresult({results:[segment(rest)]});mic.onend()});
  assert.equal(requests.length,count+2,'final words after stop accepted once');
  await submitVoice();

  await fresh();
  await click('음성 도전');
  await act(async()=>{mic.onresult({results:[part]});mic.onerror({error:'no-speech'})});
  assert.ok(button('이어서 말하기'));
  await click('다 말했어요');
  assert.match(document.body.textContent,/이렇게 들렸어요.*땅이 흔들리고/);
  assert.equal(requests.length,count+2,'incomplete manual submission cannot save');
  await click('다시 말하기');
  assert.doesNotMatch(document.querySelector('[data-v2-memory-recording]').textContent,/땅이 흔들리고/);
  await act(async()=>mic.onresult({results:[segment(whole)]}));
  await submitVoice();
  console.log('PASS Psalm 46:2 pauses, interim corrections, speech restarts, explicit submission and late callbacks.');
  // Closing and backgrounding must preserve the attempt, not award a result.
  const { memoryDraftKey, cleanMemoryDrafts, readMemoryDraft } = load('@/lib/memoryDraft');
  const key = memoryDraftKey('owner', 95, verse);
  const reopen = async (v = verse) => { attempt++; await render(v); };
  const visibility = hidden => act(async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new window.Event('visibilitychange'));
  });
  const keyDown = (key, options = {}) => act(async () => {
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, ...options }));
  });
  const typeAnswer = value => act(async () => {
    const area = document.querySelector('textarea');
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(area, value);
    area.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await reopen();
  assert.equal(document.activeElement.tagName, 'H2');
  assert.ok(document.querySelector('[role="dialog"][aria-modal="true"]'));
  await keyDown('Tab', { shiftKey: true });
  assert.equal(document.activeElement, button('바로 도전하기'));
  await keyDown('Tab');
  assert.equal(document.activeElement.getAttribute('aria-label'), '배경음악 설정 · 무음');
  const beforeClose = closed;
  await keyDown('Escape', { isComposing: true });
  assert.equal(closed, beforeClose);
  await keyDown('Escape');
  assert.equal(closed, beforeClose + 1);
  assert.match(document.body.textContent, /연습 약 1분 15초/);
  await click('빠르게3초마다');
  assert.match(document.body.textContent, /연습 약 45초/);
  await click('천천히10초마다');
  assert.match(document.body.textContent, /연습 약 2분 30초/);
  await click('직접넘기기');
  assert.ok(!document.body.textContent.includes('연습 약'));
  await click('연습 시작하기');
  assert.ok(button('이전').disabled);
  await click('다음');
  assert.equal(button('2단계').getAttribute('aria-current'), 'step');
  await reopen();
  await click('이어서 연습하기');
  assert.ok(button('자동 진행'));
  await click('이전');
  assert.ok(button('이전').disabled);
  await click('5단계');
  for (let i=0; i<4; i++) await click('다음');
  await click('도전하기');
  assert.ok(button('도전').disabled);
  await click('처음부터');
  await click('보통5초마다');
  await click('연습 시작하기');
  await click('3단계');
  await visibility(true);
  await visibility(false);
  assert.ok(button('이어하기'));
  assert.ok(!document.body.textContent.includes('이어서 연습할까요'));
  await reopen();
  assert.match(document.body.textContent, /3단계/);
  await click('이어서 연습하기');
  assert.equal(button('3단계').getAttribute('aria-current'), 'step');
  await click('일시정지');
  await click('다음');
  assert.ok(button('이어하기'));
  await click('1단계');
  assert.ok(button('이어하기'));
  await click('도전');
  const total = requests.length;
  await click('음성 도전');
  const interrupted = mic;
  await visibility(true);
  await visibility(false);
  assert.ok(interrupted.aborted);
  await act(async () => voice(interrupted));
  assert.equal(requests.length, total);
  await click('음성 도전');
  await act(async () => mic.onerror({ error: 'not-allowed' }));
  await typeAnswer('한글 조합 중');
  await visibility(true);
  await visibility(false);
  assert.equal(document.querySelector('textarea').value, '한글 조합 중');
  assert.equal(readMemoryDraft(key).writing, '한글 조합 중');
  assert.equal(readMemoryDraft(memoryDraftKey('another', 95, verse)), null);
  assert.equal(readMemoryDraft(memoryDraftKey('owner', 94, verse)), null);
  await reopen({...verse, selectionId: 'new'});
  assert.ok(button('바로 도전하기'));
  await reopen();
  assert.doesNotMatch(document.body.textContent, /한글 조합 중|테스트/);
  window.confirm = () => false;
  await click('처음부터 다시 하기');
  await click('이어서 연습하기');
  assert.equal(document.querySelector('textarea').value, '한글 조합 중');
  await click('2단계');
  assert.equal(document.querySelector('textarea').value, '한글 조합 중');
  await click('정답 확인');
  await click('정답 가리기');
  await reopen();
  await click('이어서 연습하기');
  await write('테스트');
  assert.equal(requests.length, total, 'resuming cannot remove assisted status');
  await click('전체 암송 도전하기');
  await click('쓰기 도전');
  await typeAnswer('테스트');
  await reopen();
  await click('이어서 연습하기');
  assert.equal(requests.length, total, 'restoring must not submit');
  await click('채점하기');
  await keyDown('Escape');
  assert.equal(closed, beforeClose + 1, 'do not dismiss a pending save');
  await reply({error:{message:'offline'}});
  assert.equal(readMemoryDraft(key).writing, '테스트');
  await click('다시 저장');
  await reply({data});
  assert.equal(readMemoryDraft(key), null);
  await reopen();
  await click('바로 도전하기');
  await click('쓰기 도전');
  await typeAnswer('삭제');
  await reopen();
  window.confirm = () => true;
  await click('처음부터 다시 하기');
  assert.equal(readMemoryDraft(key), null);
  await click('바로 도전하기');
  const store = window.localStorage;
  const snapshot = JSON.parse(store.getItem(key));
  store.setItem(key, JSON.stringify({...snapshot, expires: Date.now() - 1}));
  assert.equal(readMemoryDraft(key), null);
  store.setItem(key, '{invalid');
  assert.equal(readMemoryDraft(key), null);
  store.setItem('unrelated', 'keep');
  store.setItem(key, JSON.stringify(snapshot));
  cleanMemoryDrafts(true);
  assert.equal(store.getItem(key), null);
  assert.equal(store.getItem('unrelated'), 'keep');
  const storageProto = Object.getPrototypeOf(store);
  const original = storageProto.setItem;
  storageProto.setItem = () => { throw new Error('QuotaExceededError'); };
  await click('쓰기 도전');
  await typeAnswer('안전');
  assert.match(document.body.textContent, /임시 저장할 수 없어요/);
  assert.equal(document.querySelector('textarea').value, '안전');
  storageProto.setItem = original;
  console.log('PASS resume, pause, focus, IME, permissions, assistance, account/selection scope, expiry, sign-out and quota.');
  // Exercise the real audio hook and modal without a network, microphone or speaker.
  const { readPreferences } = load('@/lib/trainerMusic');
  assert.deepEqual(readPreferences(), { volume:20, writing:false });
  const prefKey = 'oneverse:trainer-audio:v1';
  store.setItem(prefKey, JSON.stringify({ id:'rain', volume:0, writing:true }));
  assert.deepEqual(readPreferences(), { volume:0, writing:true });
  store.setItem(prefKey, JSON.stringify({ id:'rain', volume:27, writing:false }));
  let audio, blocked = false, starts = 0;
  global.Audio = class {
    constructor() { audio = this; this.paused = true; this.volume = 1; }
    play() {
      starts++;
      if (blocked) return Promise.reject(new Error('NotAllowedError'));
      this.paused = false;
      return Promise.resolve();
    }
    pause() { this.paused = true; }
    removeAttribute() {}
    load() {}
  };
  const named = label => act(async () => document.querySelector('[aria-label="' + label + '"]').click());
  await reopen({...verse, selectionId:'music'});
  assert.equal(audio, undefined);
  await named('배경음악 설정 · 무음');
  const toggleMusic = () => act(async () => document.querySelector('[role=switch]').click());
  assert.match(document.body.textContent, /고요한 숲.*숲길을 따라/);
  assert.doesNotMatch(document.body.textContent, /빗소리|시안|미리 듣기/);
  await toggleMusic();
  await act(async()=>document.querySelector('input[type=checkbox]').click());
  await keyDown('Escape');
  assert.equal(document.activeElement.getAttribute('aria-label'), '배경음악 설정 · 대기 중');
  assert.deepEqual(readPreferences(), { volume:27, writing:true });
  assert.equal(audio, undefined, 'no streaming on intro');
  await click('직접넘기기');
  await click('연습 시작하기');
  assert.equal(audio.src, '/audio/trail.mp3');
  assert.ok(audio.loop && !audio.paused);
  document.documentElement.classList.toggle('dark');
  await render({...verse, selectionId:'music'});
  assert.equal(starts, 1, 'appearance must not restart music');
  version = 'new';
  await render({...verse, selectionId:'music'});
  assert.equal(audio.src, '/audio/trail.mp3', 'keep the same track until next session');
  await named('배경음악 설정 · 재생 중');
  await toggleMusic();
  await act(async()=>new Promise(resolve=>setTimeout(resolve, 380)));
  assert.ok(audio.paused);
  assert.equal(starts, 1);
  version = 'classic';
  await reopen({...verse, selectionId:'music'});
  // A fresh provider restores the persisted theme just after initial render.
  version = 'new';
  await render({...verse, selectionId:'music'});
  await named('배경음악 설정 · 무음');
  assert.match(document.body.textContent, /따스한 서재.*은혜의 단비/);
  assert.equal(document.querySelector('input[type=range]').value, '27');
  assert.ok(document.querySelector('input[type=checkbox]').checked);
  await toggleMusic();
  await keyDown('Escape');
  await click('이어서 연습하기');
  assert.equal(audio.src, '/audio/study.mp3');
  assert.equal(audio.paused, false);
  await act(async()=>window.dispatchEvent(new window.Event('pagehide')));
  assert.equal(audio.paused, true);
  blocked = true;
  await click('배경음악 이어 듣기');
  assert.equal(audio.paused, true);
  blocked = false;
  await click('음악을 재생하지 못했어요 · 다시 시도');
  assert.equal(audio.paused, false);
  await click('자동 진행');
  await click('일시정지');
  await act(async()=>new Promise(resolve=>setTimeout(resolve, 380)));
  assert.equal(audio.paused, true);
  await click('이어하기');
  assert.equal(audio.paused, false);
  await click('도전');
  await click('쓰기 도전');
  assert.equal(audio.paused, false);
  window.SpeechRecognition = class {
    start() { assert.equal(audio.paused, true); }
    abort() {}
  };
  await click('음성 도전');
  assert.ok(button('다 말했어요'));
  assert.ok(document.querySelector('[aria-haspopup=dialog]').disabled);
  version = 'dawn';
  await reopen({...verse, selectionId:'dawn'});
  await named('배경음악 설정 · 무음');
  assert.match(document.body.textContent, /새벽 바다.*바다 끝에서도/);
  await toggleMusic();
  await keyDown('Escape');
  await click('직접넘기기');
  await click('연습 시작하기');
  assert.equal(audio.src, '/audio/dawn-sea.mp3');
  assert.ok(audio.loop && !audio.paused);
  assert.ok(fs.statSync(path.join(__dirname, '../public', audio.src)).size > 0);
  await act(async()=>root.unmount());
  assert.ok(audio.paused);
  console.log('PASS theme music, mute, volume, manual and timed training, pause, interruptions, retry, writing and voice isolation.');
  console.log('PASS trainer grading, pending, retry without regrading, stale selection, duplicate taps, delayed voice results, server acknowledgement, no animation dependency.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
