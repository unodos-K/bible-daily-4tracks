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
