import { gradeMemoryAnswer, normalizeMemoryAnswer } from './utils';

// Only these full compounds are interchangeable in speech. Never strip a
// final consonant or a particle from arbitrary words.
function spokenForm(text: string) {
  return normalizeMemoryAnswer(text)
    .replace(/바닷속/g, '바다속')
    .replace(/바닷물/g, '바다물')
    .replace(/나뭇잎/g, '나무잎')
    .replace(/나뭇가지/g, '나무가지')
    .replace(/햇빛/g, '해빛');
}

const digits = '영일이삼사오육칠팔구';
const tens = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
const ones = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
const counters = /^(?:명|사람|지파|제자|형제|아들|딸|개|가지|살|해|달|날|마리|번|척|자루|광주리|바구니|돌|쌍|시간|시|권|성읍|규빗|세겔|달란트|데나리온|민족|나라|왕|군데|곳|집|채|잔|배|덩이|마을)/;
const units = /^(?:년|월|일|세|천|만|억|분|초|개월|킬로미터|미터|리터|그램|대|위|주간|장|절)/;

function sino(n: number): string {
  if (n === 0) return '영';
  if (n >= 10000) {
    const high = Math.floor(n / 10000);
    return (high === 1 ? '' : sino(high)) + '만' + (n % 10000 ? sino(n % 10000) : '');
  }
  let out = '';
  for (const [place, unit] of [[1000, '천'], [100, '백'], [10, '십'], [1, '']] as const) {
    const d = Math.floor(n / place) % 10;
    if (d) out += (d === 1 && unit ? '' : digits[d]) + unit;
  }
  return out;
}

// The Bible spells quantities out. Convert only unambiguous integer tokens
// in the transcript, using the expected counter to choose a Korean reading.
function expandNumbers(transcript: string, expected: string) {
  if (!/\d/.test(transcript)) return spokenForm(transcript);
  // Never collapse "4.0", "4-0", "4 0", or a malformed thousands group to 40.
  const grouped = transcript.replace(/\b[1-9]\d{0,2}(?:,\d{3})+(?![\d,])/g, token => token.replace(/,/g, ''));
  if (/\d[^\d가-힣A-Za-z]+\d|[-−]\s*\d/.test(grouped)) return transcript;
  const parts = spokenForm(grouped).split(/(\d+)/);
  let output = parts[0];
  for (let i = 1; i < parts.length; i += 2) {
    const token = parts[i], after = parts[i + 1];
    const n = Number(token);
    let word = token;
    if (token.length <= 8 && !/^0\d/.test(token) &&
        (counters.test(after) || units.test(after))) {
      word = sino(n);
      if (n > 0 && n < 100 && counters.test(after)) {
        const native = n === 20 ? '스무' : tens[Math.floor(n / 10)] + ones[n % 10];
        // '이 사람' (this person) must never match '2사람' (two people).
        if (n < 10 || expected.startsWith(native, output.length)) word = native;
      }
    }
    output += word + after;
  }
  return output;
}

// Examine whole alternatives, never splice words from different hypotheses.
// Use the first transcript for feedback if none of the alternatives matches.
export const voiceLimit = 3;
export function gradeVoiceCandidates(chunks: string[], candidates: string[]) {
  const normalized = chunks.map(spokenForm);
  const expected = spokenForm(normalized.join(''));
  const options = candidates.slice(0, voiceLimit).filter(text => normalizeMemoryAnswer(text));
  const transcript = options[0] ?? '';
  let first = transcript;
  for (const text of options) {
    if (text.length > 4096) continue;
    const spoken = expandNumbers(text, expected);
    if (text === transcript) first = spoken;
    if (expected && spoken === expected) {
      return { transcript: text, result: { correct: true, different: [], canPractice: false } };
    }
  }
  // Don't flag an accepted spelling as a second mistake during phrase practice.
  const parts = normalized.join('') === expected ? normalized : chunks;
  return { transcript, result: gradeMemoryAnswer(parts, first) };
}
