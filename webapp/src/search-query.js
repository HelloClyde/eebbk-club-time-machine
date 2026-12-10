export function searchTokens(query) {
  return String(query || '').toLowerCase().trim().split(/\s+/u).filter(Boolean)
}

export function searchIndexTerms(tokens) {
  const terms = new Set()
  for (const token of tokens) {
    const chars = Array.from(token)
    if (chars.length === 1) terms.add(chars[0])
    else for (let i = 0; i < chars.length - 1; i++) terms.add(chars[i] + chars[i + 1])
  }
  return [...terms]
}

export function matchesSearchTokens(tokens, fields) {
  return tokens.every(token => fields.some(field => (field || '').toLowerCase().includes(token)))
}

export function highlightSearchTokens(value, tokens) {
  if (!tokens.length) return [{ text: value, match: false }]
  const lower = value.toLowerCase()
  const marked = new Uint8Array(value.length)
  for (const token of tokens) {
    let position = 0
    while ((position = lower.indexOf(token, position)) !== -1) {
      marked.fill(1, position, position + token.length)
      position += token.length
    }
  }
  const parts = []
  let start = 0
  for (let i = 1; i <= value.length; i++) {
    if (i === value.length || marked[i] !== marked[start]) {
      parts.push({ text: value.slice(start, i), match: Boolean(marked[start]) })
      start = i
    }
  }
  return parts
}
