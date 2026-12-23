// Protecciones sencillas: cabeceras, CORS de solo lectura, CSRF por origen (y Fetch Metadata), límites por IP,
// tokens firmados para los comentarios y el filtro que decide qué comentario va directo a spam.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { one, query } from './db.js'
import { httpError } from './lib/http.js'

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  next()
}

// CORS para usar la API pública desde otras webs (Astro en desarrollo, la nave 3D…). Nunca con cookies.
export function cors(origins) {
  const allowed = new Set(origins)
  return (req, res, next) => {
    const origin = req.headers.origin
    if (origin && (allowed.has('*') || allowed.has(origin))) {
      res.setHeader('Access-Control-Allow-Origin', allowed.has('*') ? '*' : origin)
      res.setHeader('Vary', 'Origin')
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    next()
  }
}

// Lo que cambia cosas en el panel solo se acepta desde el mismo origen (o desde APP_ORIGINS, si el panel
// se sirve en otro dominio). Detrás del proxy, req.host respeta X-Forwarded-Host gracias a «trust proxy».
// Además del Origin se mira Sec-Fetch-Site, que los navegadores actuales mandan siempre y no se puede falsear
// desde una página: si dice que la petición viene de otra web (o de un subdominio), fuera.
const extraOrigins = new Set(String(process.env.APP_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean))
export function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const origin = req.headers.origin
  if (origin && extraOrigins.has(origin)) return next()
  const site = req.headers['sec-fetch-site']
  if (site === 'cross-site' || site === 'same-site') return next(httpError(403, 'Petición rechazada: viene de otro sitio.'))
  if (origin) {
    let host = null
    try { host = new URL(origin).host } catch {}
    if (host !== req.host && host !== req.headers.host) {
      return next(httpError(403, 'Petición rechazada: viene de otro sitio.'))
    }
  }
  next()
}

// Clave de una IP para los límites. Una conexión IPv6 de casa suele traer un /64 entero: se agrupa por ese
// prefijo, o un bot podría estrenar dirección en cada intento. Las IPv4 escritas como IPv6 (::ffff:…) se
// tratan como IPv4.
export function ipKey(ip) {
  ip = String(ip || '').split('%')[0]
  const v4 = ip.match(/^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i)
  if (v4) return v4[1]
  if (!ip.includes(':')) return ip
  const [head, tail = ''] = ip.split('::')
  const h = head ? head.split(':') : []
  const t = tail ? tail.split(':') : []
  const groups = ip.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h
  return `${groups.slice(0, 4).map((g) => (g || '0').toLowerCase().replace(/^0+(?=.)/, '')).join(':')}::/64`
}

const buckets = new Map()
const recent = (key, windowMs) => (buckets.get(key) || []).filter((t) => t > Date.now() - windowMs)
let pruned = 0
function prune() {
  if (buckets.size < 5000 || Date.now() - pruned < 60_000) return // recorrerlos todos en cada petición saldría caro
  pruned = Date.now()
  const cutoff = pruned - 3600_000
  for (const [k, v] of buckets) if (v.every((t) => t < cutoff)) buckets.delete(k)
}
// Cuenta un intento y dice si ya van demasiados en la ventana.
export function tooMany(key, max, windowMs) {
  prune()
  const hits = recent(key, windowMs)
  const blocked = hits.length >= max
  if (!blocked) hits.push(Date.now())
  buckets.set(key, hits)
  return blocked
}
// Para lo que se puede adivinar probando (contraseñas y códigos). Solo cuentan los fallos.
//   limits = [[clave, máximo, ventana en ms], …]; check() comprueba y devuelve algo falso si no era bueno.
// El intento se apunta ANTES de comprobarlo y se perdona después si acierta (o si no se ha podido comprobar).
// Al revés, cien peticiones a la vez pasarían todas mientras la primera aún se está comprobando.
export async function limited(limits, message, check) {
  prune()
  const full = () => limits.some(([key, max, windowMs]) => recent(key, windowMs).length >= max)
  if (full()) throw httpError(429, message)
  const at = Date.now()
  for (const [key, , windowMs] of limits) buckets.set(key, [...recent(key, windowMs), at])
  const last = full() // si falla, este era el último intento
  const forgive = () => {
    for (const [key] of limits) {
      const hits = buckets.get(key) || []
      const i = hits.indexOf(at)
      if (i >= 0) buckets.set(key, hits.toSpliced(i, 1))
    }
  }
  let result
  try {
    result = await check()
  } catch (err) {
    forgive()
    throw err
  }
  if (result) forgive()
  return { result, last }
}
export const clearFailures = (key) => buckets.delete(key)

let secret = null
export async function serverSecret() {
  if (secret) return secret
  secret = process.env.APP_SECRET || (await one("SELECT value FROM settings WHERE key = 'secret'"))?.value
  if (!secret) {
    await query("INSERT INTO settings (key, value) VALUES ('secret', $1) ON CONFLICT (key) DO NOTHING", [randomBytes(32).toString('hex')])
    secret = (await one("SELECT value FROM settings WHERE key = 'secret'")).value
  }
  return secret
}

// Huella de la IP: sirve para agrupar comentarios del mismo remitente y bloquearlo, sin guardar la IP.
export const ipHash = async (ip) => createHash('sha256').update(`${await serverSecret()}|${ipKey(ip)}`).digest('hex').slice(0, 32)

// El formulario pide un token al abrir la entrada y lo devuelve con el comentario: un bot que dispare
// directo contra la API no lo tiene, y obliga a esperar unos segundos. Caduca a las 24 horas.
const MIN_AGE_MS = Number(process.env.COMMENT_MIN_AGE_MS || 3000)
const MAX_AGE_MS = 24 * 3600 * 1000
const sign = async (slug, ts) => createHmac('sha256', await serverSecret()).update(`${slug}|${ts}`).digest('hex').slice(0, 40)

export async function commentToken(slug) {
  const ts = Date.now()
  return `${ts}.${await sign(slug, ts)}`
}

export async function checkCommentToken(slug, token) {
  const [tsText, mac] = String(token || '').split('.')
  const ts = Number(tsText)
  const expected = await sign(slug, ts)
  const valid = Number.isFinite(ts) && typeof mac === 'string' && mac.length === expected.length
    && timingSafeEqual(Buffer.from(mac), Buffer.from(expected))
  if (!valid || Date.now() - ts > MAX_AGE_MS) throw httpError(400, 'La página llevaba demasiado tiempo abierta: recárgala y vuelve a enviarlo.')
  if (Date.now() - ts < MIN_AGE_MS) throw httpError(400, 'Demasiado rápido. Espera un momento y vuelve a enviarlo.')
}

// En una bitácora personal un comentario con enlaces es casi siempre spam: se queda como tal para revisar.
export const looksSpammy = (body) => /https?:\/\/|www\.|\[url=/i.test(body)
const linkInName = (author) => looksSpammy(author) || /\.(com|net|org|info|biz|xyz|top|ru|shop|online|site)\b/i.test(author)

// Para comparar textos: sin mayúsculas, tildes, letras decorativas (ｃａｓｉｎｏ, 𝐜𝐚𝐬𝐢𝐧𝐨) ni caracteres invisibles.
export const fold = (s) => String(s ?? '').normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase()

// Palabras vetadas: las escribe el capitán en el panel (una por línea) y se guardan en settings.
const BLOCKLIST_KEY = 'comment_blocklist'
let blocklist = { at: 0, words: [] }
async function blockedWords() {
  if (Date.now() - blocklist.at < 30_000) return blocklist.words
  const row = await one('SELECT value FROM settings WHERE key = $1', [BLOCKLIST_KEY])
  blocklist = { at: Date.now(), words: String(row?.value || '').split('\n').map((w) => fold(w).trim()).filter(Boolean) }
  return blocklist.words
}
export async function getBlocklist() {
  return String((await one('SELECT value FROM settings WHERE key = $1', [BLOCKLIST_KEY]))?.value || '')
}
export async function setBlocklist(text) {
  const clean = String(text ?? '').split('\n').map((w) => w.trim()).filter(Boolean).slice(0, 500).join('\n')
  await query(
    'INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
    [BLOCKLIST_KEY, clean])
  blocklist.at = 0
  return clean
}

// Decide cómo entra un comentario nuevo. Al visitante se le contesta lo mismo en los dos casos («pendiente»):
// el spam no se borra, se queda en su pestaña del panel con el motivo, por si hubiera un falso positivo.
export async function screenComment({ author, body, website, ipHash: sender }) {
  const reasons = []
  if (looksSpammy(body)) reasons.push('lleva enlaces')
  if (linkInName(author)) reasons.push('el nombre parece una web')
  const text = fold(`${author}\n${body}\n${website || ''}`)
  const word = (await blockedWords()).find((w) => text.includes(w))
  if (word) reasons.push(`palabra vetada «${word}»`)
  if (sender && (await one('SELECT 1 AS b FROM comment_blocks WHERE ip_hash = $1', [sender]))) reasons.push('remitente bloqueado')
  return { status: reasons.length ? 'spam' : 'pending', reason: reasons.join(', ') || null }
}
