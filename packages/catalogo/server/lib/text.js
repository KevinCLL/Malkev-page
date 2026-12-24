// Utilidades de texto compartidas por la API, el seed y los importadores.
// IMPORTANTE: el hilo de importadores genera slugs con esta misma regla para casar con ON CONFLICT (kind, slug).
export function slugify(text, max = 80) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '') || 'sin-titulo'
}

// Las entidades que escribe el editor (&amp;, &lt;…) y las tipográficas de las entradas antiguas. Las letras con
// tilde (&aacute;, &ntilde;…) se componen con su acento.
const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', middot: '·', bull: '•',
  laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', iexcl: '¡', iquest: '¿', euro: '€', deg: '°',
  copy: '©', times: '×', szlig: 'ß', ordf: 'ª', ordm: 'º',
}
const ACCENTS = { acute: '\u0301', grave: '\u0300', circ: '\u0302', uml: '\u0308', tilde: '\u0303', cedil: '\u0327' }

export function decodeEntities(text) {
  return String(text ?? '').replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (all, hex, dec, name) => {
    if (name) {
      const accented = /^([a-z])(acute|grave|circ|uml|tilde|cedil)$/i.exec(name)
      return ENTITIES[name] ?? (accented ? (accented[1] + ACCENTS[accented[2].toLowerCase()]).normalize('NFC') : all)
    }
    const code = hex ? Number.parseInt(hex, 16) : Number(dec)
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : ' '
  })
}

export function stripHtml(html) {
  const text = String(html ?? '')
    .replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|blockquote|pre|tr|td|th|figure|figcaption|hr)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
  return decodeEntities(text).replace(/\s+/g, ' ').trim()
}

export const wordCount = (html) => {
  const t = stripHtml(html)
  return t ? t.split(' ').length : 0
}

export function excerpt(html, max = 220) {
  const t = stripHtml(html)
  if (t.length <= max) return t
  return t.slice(0, max).replace(/\s+\S*$/, '') + '…'
}
