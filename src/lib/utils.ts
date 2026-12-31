// Ignore typography, not words, numbers, negations or symbols. Use the same
// canonical form for voice and writing. A blank answer is never a match.
const typography = new RegExp("[\\s\\p{P}]", "gu");

export function normalizeMemoryAnswer(text: string): string {
  return text.normalize('NFC').replace(typography, '');
}

export type MemoryGrade = {
  correct: boolean;
  different: number[];
  canPractice: boolean;
};

// Align at character level, then map edits back to original, zero-based phrase
// positions. Only exact equality can pass. Distance only selects the feedback.
export function gradeMemoryAnswer(chunks: string[], answer: string): MemoryGrade {
  const parts = chunks.map(normalizeMemoryAnswer);
  const target = parts.join('');
  const input = normalizeMemoryAnswer(answer);
  const miss = { correct: false, different: [], canPractice: false };
  if (!target || !input) return miss;
  if (target === input) return { ...miss, correct: true };
  // Avoid allocating an unbounded matrix on paste or corrupt legacy data.
  if (input.length > target.length * 2 || target.length > 1000) return miss;

  const owner = parts.flatMap((part, index) => Array<number>(part.length).fill(index));
  const n = target.length, m = input.length;
  const rows = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let j = 0; j <= m; j++) rows[0][j] = j;
  for (let i = 1; i <= n; i++) {
    rows[i][0] = i;
    for (let j = 1; j <= m; j++) {
      rows[i][j] = target[i-1] === input[j-1] ? rows[i-1][j-1]
        : 1 + Math.min(rows[i-1][j], rows[i][j-1], rows[i-1][j-1]);
    }
  }

  const changes = new Set<number>();
  let i = n, j = m;
  while (i || j) {
    if (i && j && target[i-1] === input[j-1]) {
      i--; j--;
    } else if (i && j && rows[i][j] === rows[i-1][j-1] + 1) {
      changes.add(owner[--i]);
      j--;
    } else if (i && rows[i][j] === rows[i-1][j] + 1) {
      changes.add(owner[--i]);
    } else {
      changes.add(owner[Math.min(i, n - 1)]);
      j--;
    }
  }
  const different = Array.from(changes).reverse();
  const canPractice = different.length <= 2 && different.length < parts.length && rows[n][m] * 5 <= n;
  return { correct: false, different, canPractice };
}
