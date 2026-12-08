/**
 * Spelling-tolerant fuzzy search utility using normalized Damerau-Levenshtein
 * distance plus prefix/substring matching for tasks and study notes.
 */

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function damerauLevenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const dp: number[][] = Array.from({ length: la + 1 }, () => Array<number>(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[la][lb];
}

function maxTypoDistance(tokenLength: number): number {
  if (tokenLength <= 2) return 0;
  if (tokenLength <= 4) return 1;
  if (tokenLength <= 8) return 2;
  return 3;
}

/**
 * Returns true if all query words match at least one word or substring
 * in any of the target fields, allowing typos (swapped/missing/extra letters).
 */
export function fuzzyMatch(rawQuery: string, ...fields: Array<string | null | undefined>): boolean {
  const query = normalizeToken(rawQuery);
  if (!query) return true;

  const combined = normalizeToken(fields.filter(Boolean).join(' '));
  if (!combined) return false;
  if (combined.includes(query)) return true;

  const queryWords = query.split(' ').filter(Boolean);
  const targetWords = combined.split(' ').filter(Boolean);
  if (queryWords.length === 0) return true;

  return queryWords.every((qWord) => {
    const allowed = maxTypoDistance(qWord.length);
    for (const tWord of targetWords) {
      if (tWord.includes(qWord) || qWord.includes(tWord)) return true;
      // Compare prefix when user is halfway through typing a longer word
      const compareTarget =
        tWord.length > qWord.length + 2 ? tWord.slice(0, qWord.length + 1) : tWord;
      if (Math.abs(compareTarget.length - qWord.length) > allowed + 1) continue;
      if (damerauLevenshtein(qWord, compareTarget) <= allowed) {
        return true;
      }
    }
    return false;
  });
}
