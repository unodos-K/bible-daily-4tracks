// No microphone, network or user records. Run with node scripts/test-memory-grading.cjs.
const assert = require('node:assert/strict');
const {gradeMemoryAnswer: grade, normalizeMemoryAnswer: clean} = require('./load-reader-module.cjs')('utils');
const bible = require('../src/data/chunked_text.json');
const psalm = bible['시편'][46][2].split('/').map(s => s.trim());
const reversed = psalm.join(' ').replace('두려워하지 않는다','두려워한다');
assert.deepEqual(grade(psalm, reversed),{correct:false, different:[5],canPractice:true});
assert.deepEqual(grade(['가나다라','마바사아','자차카타'], '가나더라마바사아자차카토').different, [0,2]);
assert.equal(grade(psalm, psalm[0]).canPractice, false);
assert.equal(grade(['같은','같은','단어'], '같은단어').correct,false);
assert.equal(grade(['그가','말한다'], '그는 말한다').correct,false);
assert.equal(grade(['열두','사람'], '사람 열두').correct,false);
assert.equal(grade(['40일'], '4일').correct,false);
assert.equal(grade(['말씀'], '말씀'.repeat(50000)).correct,false);
assert.equal(grade(['...'], '').correct,false);
let total=0, local=0, swaps=0;
for(const chapters of Object.values(bible)) for(const chapter of Object.values(chapters)) {
  for(const raw of Object.values(chapter)) {
    const parts=raw.split('/').map(s=>s.trim()).filter(Boolean);
    const full=parts.join(' '), text=clean(full), mid=Math.floor(text.length/2);
    assert.ok(text);
    assert.ok(grade(parts, full).correct);
    assert.ok(grade(parts, '“'+text.normalize('NFD')+'!”').correct);
    assert.ok(grade(parts, parts.join('\n  ')).correct);
    assert.ok(!grade(parts,'  … ').correct);
    const wrong=grade(parts,text.slice(0,mid)+'X'+text.slice(mid+1));
    assert.ok(!wrong.correct && wrong.different.length > 0);
    assert.ok(!grade(parts,text.slice(0,mid)+text.slice(mid+1)).correct);
    assert.ok(!grade(parts,text.slice(0,mid)+'추가'+text.slice(mid)).correct);
    if (wrong.canPractice) local++;
    const reverse=parts.slice().reverse().join(' ');
    if(clean(reverse)!==text) {
      swaps++;
      assert.ok(!grade(parts,reverse).correct);
    }
    total++;
  }
}
assert.equal(total,31081);
console.log('PASS', {total,swaps,local},'original, typography, empty, substitution, omission, insertion, order, negation and numeric cases');

const {gradeVoiceCandidates} = require('./load-reader-module.cjs')('voiceAnswer');
const heard = (expected, ...candidates) =>
  gradeVoiceCandidates(Array.isArray(expected) ? expected : [expected], candidates).result.correct;
const full = psalm.join(' ');
const allowed = full.replace('바다 속으로', '바닷속으로').replace('빠져 들어도', '빠져들어도');
const particle = allowed.replace('바닷속으로', '바닷속에');
assert.ok(heard(psalm, allowed));
assert.ok(!grade(psalm, allowed).correct, 'writing remains strict');
assert.ok(!heard(psalm, particle), 'do not silently change a particle');
assert.ok(heard(['바다 속에'], '바닷속에'));
assert.deepEqual(gradeVoiceCandidates(psalm, [allowed.replace('두려워하지 않는다','두려워한다')]).result.different,[5]);
assert.ok(!heard(psalm, reversed, particle), 'never splice different alternatives');
assert.ok(heard(psalm, particle, allowed));
assert.ok(heard(psalm, '', particle, full));
assert.ok(!heard(psalm, '', '', '', full));
assert.ok(!heard(psalm, allowed.replace('두려워하지 않는다','두려워한다')));
assert.ok(!heard(['하나님은'], '하나님이'));
assert.ok(!heard(['그가'], '그는'));
assert.ok(!heard(['바닷가'], '바다가'));
assert.ok(!heard(['이 사람'], '2사람'));
assert.ok(!heard(['사십 일'], '4.0일', '4-0일', '4 0일'));
assert.ok(!heard(['사십 일'], '040일', '4,0일', '-40일'));
assert.ok(!heard(['두 사람'], '3사람'));
assert.ok(!heard(['이틀'], '2틀'));
assert.ok(!heard(['열두 지파'], '11지파'));
assert.ok(!heard(psalm, '   ', '!', ''));
assert.ok(!heard(psalm));
for (const [written, recognized] of [
  ['사십 일 동안','40일 동안'], ['열두 지파','12지파'], ['한 사람','1사람'],
  ['두 사람','2사람'], ['스무 살','20살'], ['칠십 년','70년'],
  ['사십 일과 사십 밤','40일과 사십 밤'], ['천이백 명','1,200명'],
  ['육십만 삼천오백오십 명','603,550명'], ['오천 명과 열두 광주리','5000명과 12광주리'],
  ['나뭇잎과 햇빛','나무 잎과 해 빛'], ['바닷물에','바다 물에'],
]) {
  assert.ok(heard(written, recognized), recognized);
  assert.ok(!grade([written], recognized).correct);
}
let voices = 0;
for (const chapters of Object.values(bible)) for (const chapter of Object.values(chapters)) {
  for (const raw of Object.values(chapter)) {
    const parts = raw.split('/').map(c => c.trim()).filter(Boolean);
    assert.ok(heard(parts, parts.join(' ')));
    voices++;
  }
}
assert.equal(voices, 31081);
console.log('PASS',voices,'voice targets, spelling, integers, negative/particle guards and whole alternatives.');
