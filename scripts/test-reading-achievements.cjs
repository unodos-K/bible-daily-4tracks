const assert = require('node:assert/strict');
const load = require('./load-reader-module.cjs');
const { getReadingAchievement, celebrationLevel } = load('readingAchievements');
const { getDailyReadingByIndex } = load('bible');

function record(dayIndex, date = dayIndex) {
  const completedAt = typeof date === 'string' ? date : new Date(Date.UTC(2026, 0, date)).toISOString();
  const readDate = new Date(Date.parse(completedAt) + 9 * 3600000).toISOString().slice(0, 10);
  return { dayIndex, readDate, completedAt };
}

async function complete(before, day, date) {
  return getReadingAchievement(before, { ...before, [day]: record(day, date) }, day);
}

async function simulate() {
  const rows = [];
  const records = {};
  let verses = 0;
  const books = new Set();
  for (let day = 1; day <= 365; day++) {
    const row = await complete(records, day);
    records[day] = record(day);
    const { tracks } = await getDailyReadingByIndex(day);
    const size = tracks.flatMap(t => t.chapters).reduce((sum, ch) => sum + ch.verses.length, 0);
    verses += size;
    assert.equal(row.dayVerses, size);
    assert.equal(row.verses, verses);
    assert.equal(row.streak, day);
    assert.equal(row.totalVerses, 31081);
    assert.equal(row.totalBooks, 66);
    for (const name of row.newBookNames) {
      assert(!books.has(name), name);
      books.add(name);
    }
    assert.equal(row.completedBooks, books.size);
    assert.equal(row.percent === 100, day === 365);
    assert.doesNotMatch(row.title + row.detail, /마음에 새겼어요|undefined/);
    rows.push(row);
  }
  assert.deepEqual([1,24,30,34,76,365].map(n => celebrationLevel(rows[n-1].kind)), [1,1,2,2,3,4]);
  assert.equal(rows[0].kind, 'first');
  assert.equal(rows[0].verses, 92);
  assert.equal(rows[24].verses, 2337);
  assert.deepEqual(rows[24].newBookNames, ['창세기']);
  assert.match(rows[74].detail, /민수기와 마가복음 완독까지 딱 하루/);
  assert.equal(rows[75].title, '민수기와 마가복음을 완독했어요!');
  assert.deepEqual(rows.slice(0, 100).filter(r => r.crossedPercent).map(r => r.dayIndex), [34, 65, 98]);
  assert.equal(rows[99].verses, 9594);
  assert.equal(rows[99].percent, 30.9);
  assert.equal(rows[99].completedBooks, 7);
  assert.deepEqual(rows[99].nextBook, { name: '여호수아', remaining: 5 });
  assert.equal(rows[364].kind, 'bible');
  assert.equal(rows[364].completedBooks, 66);
  assert.equal(rows[364].verses, 31081);

  const missing = Object.fromEntries(Object.entries(records).filter(([d]) => +d < 105 && +d !== 95));
  const partial = await complete(missing, 105);
  assert(!partial.newBookNames.includes('여호수아'));
  assert.deepEqual(partial.nextBook, { name: '여호수아', remaining: 1 });
  const catchUp = await complete({ ...missing, 105: record(105) }, 95, 106);
  assert.deepEqual(catchUp.newBookNames, ['여호수아']);
  assert.equal(catchUp.verses, rows[104].verses);
  assert.equal(catchUp.streak, 11);
  const midnight = await complete({ 1: record(1, '2026-01-01T14:59:59Z') }, 2, '2026-01-01T15:00:00Z');
  assert.equal(midnight.streak, 2);
  assert.equal(midnight.firstDate, '2026-01-01');
  assert.equal(midnight.endDate, '2026-01-02');
  assert.equal((await complete({ 1: record(1) }, 2, 3)).streak, 1);
  const extra = await complete({ 1: record(1), 2: record(2), 3: record(3) }, 4, 3);
  assert.equal(extra.streak, 3);
  assert.equal(extra.reachedStreak, false);
  assert.equal(extra.verses, rows[3].verses);
  const selected = { 1: { ...record(1), oneVerse: { verse: 1 } } };
  const cleared = { 1: record(1) };
  assert.equal(await getReadingAchievement(selected, cleared, 1), null);
  const reselected = await getReadingAchievement(cleared, selected, 1, true);
  assert.equal(reselected.kind, 'reselected');
  assert.equal(celebrationLevel(reselected.kind), 1);
  assert.equal(await getReadingAchievement(selected, selected, 1), null, 'direct change is not a replay');
  assert.equal(await getReadingAchievement(selected, cleared, 1, true), null);
  for (const [day,through] of [[95,100],[25,25],[34,34],[76,76],[365,365],[95,365]]) {
    const before = Object.fromEntries(Object.entries(records).filter(([d]) => +d <= through));
    const after = { ...before, [day]: { ...before[day], oneVerse: {verse: 1} } };
    const replay = await getReadingAchievement(before, after, day, true);
    assert.equal(replay.kind, 'reselected');
    assert.equal(celebrationLevel(replay.kind), 1);
    assert.equal(replay.reachedStreak, false);
    assert.equal(replay.crossedPercent, null);
    assert.deepEqual(replay.newBookNames, []);
    for (const key of ['verses','streak','percent','completedBooks','firstDate','endDate']) {
      assert.equal(replay[key],rows[through-1][key], 'replay Day '+day+' after '+through+' preserves '+key);
    }
  }
  assert.equal(await getReadingAchievement(selected, {}, 1), null);
  assert.equal(await complete({}, 366), null);
  return rows;
}

simulate().then(rows => {
  if (process.argv.includes('--simulate')) console.log(JSON.stringify(rows.slice(0, 100), null, 2));
  else console.log('PASS 365일 뷰어 대조 · 66권 31,081절 · KST 자정 · 같은 날 추가 통독 · 누락 보충 · 재지정');
}).catch(error => { console.error(error); process.exitCode = 1; });
