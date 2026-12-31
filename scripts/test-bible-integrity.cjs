// npm run test:bible-integrity — run the actual reader against the bundled Korean edition.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const source = require('../src/data/bibleTexts.json');
const schedule = require('../src/data/Bible_Reading_Schedule_365.json');

// Compile just the reader's TS modules, including its lazy JSON import, without Next or a database.
const src = path.resolve(__dirname, '../src');
function loadModule(file) {
  if (file.endsWith('.json')) return require(file);
  const { outputText } = ts.transpileModule(fs.readFileSync(file + '.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  });
  const exports = {};
  const resolve = id => id.startsWith('@/') ? path.join(src, id.slice(2)) : path.resolve(path.dirname(file), id);
  new Function('exports', 'require', outputText)(exports, id => loadModule(resolve(id)));
  return exports;
}

const { getDailyReadingByIndex } = loadModule(path.join(src, 'lib/bible'));
const { BIBLE_ABBREVIATIONS } = loadModule(path.join(src, 'lib/bibleFormat'));
const chunked = require('../src/data/chunked_text.json');
const tracks = ['구약', '신약', '시편', '잠언'];
const books = Object.keys(source);
const normalize = text => text.replace(/[\s/]+/g, '');
const ref = (book, chapter, verse) => `${book} ${chapter}:${verse}`;

function checkCorpus() {
  assert.equal(books.length, 66, '성경 권수');
  assert.deepEqual(Object.keys(chunked).sort(), [...books].sort(), '본문과 뷰어의 책 이름 불일치');
  const expected = new Map();
  let chapters = 0;
  for (const book of books) {
    assert.ok(BIBLE_ABBREVIATIONS[book], `${book} 약어 누락`);
    const numbers = Object.keys(source[book]);
    assert.ok(numbers.length, `${book}에 장이 없습니다`);
    assert.deepEqual(Object.keys(chunked[book]), numbers, `${book} 장 목록 불일치`);
    for (const [index, chapter] of numbers.entries()) {
      assert.equal(chapter, String(index + 1), `${book} 장 번호 오류`);
      chapters++;
      const verses = source[book][chapter];
      const display = chunked[book][chapter];
      // This translation omits some verse numbers. Use its actual keys, not 1..lastVerse.
      assert.ok(Object.keys(verses).length, `${book} ${chapter}장에 절이 없습니다`);
      assert.deepEqual(Object.keys(display), Object.keys(verses), `${book} ${chapter}장 절 목록 불일치`);
      for (const [verse, text] of Object.entries(verses)) {
        const key = ref(book, chapter, verse);
        assert.match(verse, /^[1-9]\d*$/, `${key} 절 번호 오류`);
        const normalized = normalize(text);
        assert.ok(normalized, `${key} 빈 본문`);
        assert.ok(normalize(display[verse]) === normalized, `${key} 원문과 암송용 본문 불일치`);
        expected.set(key, normalized);
      }
    }
  }
  assert.equal(chapters, 1189, '성경 장 수');
  assert.equal(expected.size, 31081, '성경 절 수');
  return expected;
}

function checkRange(range, type, label) {
  const { Book: book, startChapter: first, endChapter: last, startVerse: start, endVerse: end } = range;
  assert.ok(books.includes(book), `${label} 존재하지 않는 책: ${book}`);
  const category = book === '시편' || book === '잠언' ? book : books.indexOf(book) < books.indexOf('마태복음') ? '구약' : '신약';
  assert.equal(category, type, `${label} 트랙에 맞지 않는 책: ${book}`);
  assert.ok(Number.isInteger(first) && Number.isInteger(last) && first <= last, `${label} 장 범위 오류`);
  for (const [chapter, verse] of [[first, start], [last, end]]) {
    const verses = source[book][chapter];
    assert.ok(verses, `${label} 존재하지 않는 장: ${book} ${chapter}`);
    if (verse !== null) {
      assert.ok(Number.isInteger(verse) && verses[verse], `${label} 존재하지 않는 절: ${ref(book, chapter, verse)}`);
    }
  }
  assert.ok(first !== last || start === null || end === null || start <= end, `${label} 절 범위 역전`);
}

async function checkPlan() {
  const expected = checkCorpus();
  const seen = new Map();
  const duplicates = [];
  assert.equal(schedule.length, 365, '통독 일수');
  for (const [index, item] of schedule.entries()) {
    const day = index + 1;
    assert.equal(item.day, day, `Day ${day} 일정 순서 오류`);
    assert.deepEqual(Object.keys(item.tracks).sort(), [...tracks].sort(), `Day ${day} 트랙 오류`);
    const reading = await getDailyReadingByIndex(day);
    assert.equal(reading?.dayIndex, day, `Day ${day} 뷰어 조회 실패`);
    assert.deepEqual(reading.tracks.map(t => t.track.type), tracks, `Day ${day} 뷰어 트랙 오류`);
    for (const { track, chapters } of reading.tracks) {
      const range = item.tracks[track.type];
      const label = `Day ${day} ${track.type}`;
      checkRange(range, track.type, label);
      assert.equal(chapters.length, range.endChapter - range.startChapter + 1, `${label} 장 수 오류`);
      for (const [offset, chapter] of chapters.entries()) {
        assert.equal(chapter.name, range.Book, `${label} 책 이름 불일치`);
        assert.equal(chapter.chapter, range.startChapter + offset, `${label} 장 번호 불일치`);
        assert.ok(chapter.verses.length, `${label} 비어 있는 본문: ${chapter.name} ${chapter.chapter}`);
        for (const verse of chapter.verses) {
          const key = ref(chapter.name, chapter.chapter, verse.verse);
          assert.ok(expected.has(key), `${label} 존재하지 않는 구절: ${key}`);
          assert.ok(normalize(verse.displayText) === expected.get(key), `${label} 뷰어 본문 불일치: ${key}`);
          if (seen.has(key)) duplicates.push(`${key} (Day ${seen.get(key)}, ${day})`);
          else seen.set(key, day);
        }
      }
    }
  }

  const missing = [...expected.keys()].filter(key => !seen.has(key));
  if (missing.length || duplicates.length) {
    throw new Error(`누락 ${missing.length}절: ${missing.slice(0, 10).join(', ')} / 중복 배정 ${duplicates.length}건: ${duplicates.slice(0, 10).join(', ')}`);
  }
  console.log('PASS 성경 66권 · 1,189장 · 31,081절 / 365일 × 4트랙 / 누락 0 · 중복 0 · 빈 본문 0');
}

checkPlan().catch(error => {
  console.error('성경 본문 무결성 검증 실패:', error.message);
  process.exitCode = 1;
});
