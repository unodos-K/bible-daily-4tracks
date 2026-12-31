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
const { window } = new (require('jsdom').JSDOM)('<div id="root"></div>', { url: 'https://example.org' });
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
const mocks = {
  'canvas-confetti': () => effects++,
  'src/lib/supabase.ts': { supabase },
  '@/lib/chunkedBibleText': { loadChunkedBibleText: async () => ({}) },
  '@/contexts/SettingsContext': { useSettings: () => ({ autoPlayBgm: false }) },
};
function load(id, parent = 'src') {
  if (mocks[id]) return mocks[id];
  if (!id.startsWith('.') && !id.startsWith('@/')) {
    assert.ok(['react','react/jsx-runtime','lucide-react'].includes(id), 'Unexpected import: ' + id);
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
  await click('녹음 중지');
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
  await act(async()=>root.unmount());
  console.log('PASS trainer grading, pending, retry without regrading, stale selection, duplicate taps, delayed voice results, server acknowledgement, no animation dependency.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
