const assert = require('node:assert/strict');
const load = require('./load-reader-module.cjs');
const { calculateDaysSince } = load('../hooks/bible-reader/dayUtils');
const { kstIsoDate } = load('kst');
const { plannedEnd } = load('journey');
const { verseStats } = load('verseStats');
const { getReadingProgress } = load('readingRecords');
for (const zone of ['UTC', 'America/Los_Angeles', 'Asia/Seoul', 'Pacific/Auckland']) {
  process.env.TZ = zone;
  const before = Date.parse('2026-12-31T14:59:59.999Z');
  assert.equal(calculateDaysSince('2026-12-31', before), 1);
  assert.equal(calculateDaysSince('2026-12-31', before + 1), 2);
  assert.equal(kstIsoDate(before + 1), '2027-01-01');
  assert.equal(calculateDaysSince('2024-02-28', Date.parse('2024-03-01T01:00Z')), 3);
  assert.equal(calculateDaysSince('2026-03-07', Date.parse('2026-03-09T05:00Z')), 3);
  assert.equal(plannedEnd('2024-01-01'), '2024.12.30');
}
assert.deepEqual(verseStats([
  {oneVerse:{memo:{prayer:' ',application:[{text:'  ',checked:true}]}}},
  {oneVerse:{memo:{prayer:'기도'}, isMemorized:true}},
  {oneVerse:{memo:'감사'}},
]),{memorizedCount:1,footprintCount:2});
assert.deepEqual(getReadingProgress({1:{},2:{}}),{totalReadDays:2,achievementRate:0.5});
console.log('PASS KST boundary, leap and DST dates, private notes and separate completion counts');
