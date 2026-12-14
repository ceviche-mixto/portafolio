// GRADEO usa pg_trgm sin unaccent. Cada palabra recibe dos espacios al inicio y uno al final.
function trigrams(value: string) {
  const result = new Set<string>()
  for (const word of value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    const letters = [' ', ' ', ...word, ' ']
    for (let i = 0; i + 2 < letters.length; i++) {
      result.add(letters[i] + letters[i + 1] + letters[i + 2])
    }
  }
  return result
}

export function search(names: readonly string[], query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const target = trigrams(q)
  return names.map(name => {
    const source = trigrams(name)
    let shared = 0
    for (const gram of source) if (target.has(gram)) shared++
    const score = shared ? shared / (source.size + target.size - shared) : 0
    return { name, score }
  })
    // En esta demo los caracteres % y _ se buscan literalmente.
    .filter(({ name, score }) => score >= 0.1 || name.toLowerCase().includes(q))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
}
