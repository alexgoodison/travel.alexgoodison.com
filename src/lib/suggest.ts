const MIN_QUERY_LENGTH = 2;

/** Lowercase, without accents or punctuation, and with "St" as "Saint" */
export function normalizeName(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^st /, "saint ");
}

/** Fewest edits needed to turn `query` into the start of `text` */
function prefixDistance(query: string, text: string) {
  let row = Array.from({ length: text.length + 1 }, (_, j) => j);
  for (let i = 1; i <= query.length; i++) {
    const next = [i];
    for (let j = 1; j <= text.length; j++) {
      next[j] = Math.min(
        row[j] + 1,
        next[j - 1] + 1,
        row[j - 1] + (query[i - 1] === text[j - 1] ? 0 : 1),
      );
    }
    row = next;
  }
  return Math.min(...row);
}

/** Lower is better; null means no match */
function rank(query: string, name: string) {
  if (name.startsWith(query)) return 0;
  if (name.includes(` ${query}`)) return 1;

  // The longer the guess, the more typos it can have
  if (query.length < 4) return null;
  const allowedTypos = query.length >= 8 ? 3 : query.length >= 6 ? 2 : 1;
  const distance = prefixDistance(query, name);
  return distance <= allowedTypos ? 1 + distance : null;
}

/** Names starting with the query, then close misspellings */
export function suggestNames(query: string, names: string[], limit = 5) {
  const normalized = normalizeName(query);
  if (normalized.length < MIN_QUERY_LENGTH) return [];

  return names
    .map((name) => ({ name, rank: rank(normalized, normalizeName(name)) }))
    .filter((m): m is { name: string; rank: number } => m.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((match) => match.name);
}
