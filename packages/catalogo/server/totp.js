// Verificación en dos pasos: códigos TOTP (RFC 6238, los de Aegis, 2FAS, Google Authenticator, 1Password…)
// y códigos de recuperación de un solo uso. Sin dependencias: todo con node:crypto.
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export const STEP_MS = 30_000
export const DIGITS = 6

export function toBase32(buf) {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of buf) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

export function fromBase32(text) {
  const clean = String(text || '').toUpperCase().replace(/[\s=-]/g, '')
  let bits = 0
  let value = 0
  const out = []
  for (const ch of clean) {
    const i = B32.indexOf(ch)
    if (i < 0) throw new Error('Clave base32 no válida.')
    value = (value << 5) | i
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

// 20 bytes (160 bits), lo que recomienda el RFC 4226 para HMAC-SHA1.
export const newSecret = () => toBase32(randomBytes(20))

export function hotp(key, counter, digits = DIGITS) {
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(counter))
  const h = createHmac('sha1', key).update(msg).digest()
  const off = h[h.length - 1] & 0xf
  const bin = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3]
  return String(bin % 10 ** digits).padStart(digits, '0')
}

export const stepAt = (ms = Date.now()) => Math.floor(ms / STEP_MS)

export const totpAt = (secret, ms = Date.now()) => hotp(fromBase32(secret), stepAt(ms))

// Busca el código en el paso actual y en el de antes y después (relojes de móvil algo desfasados).
// Devuelve el paso que coincide, o null. `after`: los pasos ya usados no valen (un código, una vez).
export function matchTotp(secret, code, { now = Date.now(), window = 1, after = null } = {}) {
  code = String(code ?? '').replace(/\s/g, '')
  if (!/^\d{6}$/.test(code)) return null
  const key = fromBase32(secret)
  const current = stepAt(now)
  let found = null
  for (let step = current - window; step <= current + window; step++) {
    // Se comparan todos los pasos aunque ya haya uno bueno: el tiempo de respuesta no dice cuál era.
    const ok = timingSafeEqual(Buffer.from(hotp(key, step)), Buffer.from(code))
    if (ok && found === null && (after === null || step > after)) found = step
  }
  return found
}

export const otpauthUri = (secret, account, issuer = 'Malkevnia') =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}` +
  `?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${DIGITS}&period=${STEP_MS / 1000}`

// Códigos de recuperación: 12 caracteres sin los que se confunden (0/o, 1/l/i), unos 60 bits cada uno.
const RECOVERY_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export function newRecoveryCode() {
  let s = ''
  for (let i = 0; i < 12; i++) s += RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`
}
export const normalizeRecoveryCode = (code) => String(code ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
export const looksLikeRecoveryCode = (code) => normalizeRecoveryCode(code).length === 12
