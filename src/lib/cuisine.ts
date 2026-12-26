/** The one stored casing for a cuisine: trimmed, single-spaced Title Case. The database applies the same rule. */
export function normalizeCuisine(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(
      /(^|[^a-z0-9])([a-z])/g,
      (_match, lead: string, letter: string) => lead + letter.toUpperCase(),
    );
}

/** True when two cuisine values name the same cuisine, whatever their casing or spacing. */
export function sameCuisine(a: string, b: string): boolean {
  return normalizeCuisine(a) === normalizeCuisine(b);
}

/** Escapes a value for a case-insensitive exact match (ILIKE without wildcards). */
export function cuisineMatchPattern(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[\\%_]/g, (char) => `\\${char}`);
}
