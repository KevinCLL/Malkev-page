// Inicio de sesión del panel: una sola cuenta (el capitán).
//  - Contraseña con argon2id. Las scrypt de la primera versión se aceptan y se rehacen al entrar.
//  - Verificación en dos pasos opcional: códigos TOTP (RFC 6238) y códigos de recuperación de un solo uso.
//  - Sesiones en admin_sessions: la cookie lleva un token aleatorio y la base de datos solo su sha256.
//    Caducan a los 30 días, o antes si pasan 7 sin usarse.
//  - Cookie HttpOnly + SameSite=Strict; en HTTPS además Secure y prefijo __Host- (no la puede pisar un subdominio).
//  - Token CSRF ligado a la sesión (cabecera X-CSRF-Token) para todo lo que cambia cosas.
import argon2 from 'argon2'
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { one, many, query, tx } from './db.js'
import { httpError } from './lib/http.js'
import { fold, ipHash, serverSecret } from './guard.js'
import { looksLikeRecoveryCode, matchTotp, newRecoveryCode, newSecret, normalizeRecoveryCode, otpauthUri } from './totp.js'

const SESSION_DAYS = 30
const IDLE_DAYS = 7
const COOKIE = 'malkevnia_capitan'
const HOST_COOKIE = `__Host-${COOKIE}`

/* ------------------------------------------------------------ contraseñas */

// Lo que recomienda OWASP para argon2id: 19 MiB, 2 pasadas, 1 hilo (unos 30 ms). Cada intento, también los
// de un bot, cuesta eso, así que solo se calculan dos a la vez y el resto espera turno (o recibe un 503).
const ARGON2 = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }
const MAX_HASHING = 2
const MAX_WAITING = 32
let hashing = 0
const waiting = []
async function gated(fn) {
  if (hashing >= MAX_HASHING) {
    if (waiting.length >= MAX_WAITING) throw httpError(503, 'La consola está muy ocupada. Prueba dentro de un momento.')
    await new Promise((resolve) => waiting.push(resolve)) // quien termina nos cede su turno
  } else hashing++
  try {
    return await fn()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else hashing--
  }
}

// Ninguna contraseña válida pasa de 200 caracteres; el recorte evita gastar CPU en cuerpos enormes. NFKC: que
// «capitán» sea la misma contraseña en todos los teclados (hay dos formas de guardar una tilde).
const plain = (password) => String(password ?? '').slice(0, 1024).normalize('NFKC')

export const hashPassword = (password) => gated(() => argon2.hash(plain(password), ARGON2))

// Formato de la primera versión del panel: scrypt$sal$hash (N=16384, r=8, p=1).
function verifyScrypt(password, stored) {
  const [, saltHex, hashHex] = stored.split('$')
  if (!saltHex || !hashHex) return false
  const hash = scryptSync(password, Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 })
  const expected = Buffer.from(hashHex, 'hex')
  return hash.length === expected.length && timingSafeEqual(hash, expected)
}

export async function verifyPassword(password, stored) {
  stored = String(stored || '')
  try {
    if (stored.startsWith('$argon2')) return await gated(() => argon2.verify(stored, plain(password)))
    if (stored.startsWith('scrypt$')) return verifyScrypt(plain(password), stored)
  } catch (err) {
    if (err.status) throw err // la cola de argon2 está llena
  }
  return false
}

// ¿Hay que rehacer el hash al entrar? (era scrypt, o argon2 con parámetros más flojos que los de ahora)
export const needsRehash = (stored) => !String(stored).startsWith('$argon2id$') || argon2.needsRehash(stored, ARGON2)

// Con un usuario que no existe se verifica contra este hash, para que el tiempo de respuesta no lo delate.
let dummy = null
export function dummyHash() {
  dummy ??= hashPassword(randomBytes(16).toString('hex')).catch((err) => {
    dummy = null
    throw err
  })
  return dummy
}

const OBVIOUS = ['contrasena', 'password', 'malkevnia', 'capitan', 'qwerty', '123456', 'abcdef', 'admin']
export function checkNewPassword(password, username = '') {
  password = String(password || '')
  if (password.length < 10) throw httpError(400, 'La contraseña necesita al menos 10 caracteres.')
  if (password.length > 200) throw httpError(400, 'La contraseña es demasiado larga.')
  if (new Set(password).size < 5) throw httpError(400, 'La contraseña repite demasiado los mismos caracteres.')
  const folded = fold(password)
  const name = fold(username).trim()
  if (password.length < 16 && ((name && folded.includes(name)) || OBVIOUS.some((w) => folded.includes(w)))) {
    throw httpError(400, 'Es demasiado fácil de adivinar: prueba con una frase larga o con una generada por tu gestor de contraseñas.')
  }
  return password
}

// Crea la cuenta o le cambia la contraseña (desde la línea de comandos). Cambiarla cierra todas sus sesiones.
export async function upsertCaptain(username, password) {
  username = String(username || 'capitan').trim()
  checkNewPassword(password, username)
  const user = await one(
    `INSERT INTO admin_users (username, password_hash) VALUES ($1, $2)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, password_changed_at = now()
     RETURNING id, username`,
    [username, await hashPassword(password)],
  )
  await query('DELETE FROM admin_sessions WHERE user_id = $1', [user.id])
  return user
}

export async function setPassword(userId, password, username) {
  const hash = await hashPassword(checkNewPassword(password, username))
  await query('UPDATE admin_users SET password_hash = $2, password_changed_at = now() WHERE id = $1', [userId, hash])
}

export const hasCaptain = async () => !!(await one('SELECT 1 AS ok FROM admin_users LIMIT 1'))

/* ---------------------------------------------------------------- sesiones */

export const hashToken = (token) => createHash('sha256').update(token).digest('hex')

export async function createSession(req, userId, { mfa = false } = {}) {
  const token = randomBytes(32).toString('base64url')
  await query(
    `INSERT INTO admin_sessions (token_hash, user_id, user_agent, ip_hash, mfa, expires_at)
     VALUES ($1, $2, $3, $4, $5, now() + $6::interval)`,
    [hashToken(token), userId, String(req.headers['user-agent'] || '').slice(0, 200), await ipHash(req.ip), mfa, `${SESSION_DAYS} days`],
  )
  await query('DELETE FROM admin_sessions WHERE expires_at < now() OR last_seen_at < now() - $1::interval', [`${IDLE_DAYS} days`])
  return token
}

function readCookie(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()) } catch { return null }
    }
  }
  return null
}

// Con «trust proxy», req.secure ya mira X-Forwarded-Proto si el proxy es de confianza.
const isSecure = (req) => req.secure || req.headers['x-forwarded-proto'] === 'https'
// __Host- exige Secure: en http (desarrollo y pruebas) se usa el nombre de siempre.
const cookieName = (req) => (isSecure(req) ? HOST_COOKIE : COOKIE)

export function cookieHeader(req, token) {
  const parts = [`${cookieName(req)}=${token || ''}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${token ? SESSION_DAYS * 86400 : 0}`]
  if (isSecure(req)) parts.push('Secure')
  return parts.join('; ')
}

// Añade req.captain si la cookie corresponde a una sesión viva, y apunta la actividad (como mucho cada 5 min).
export async function attachCaptain(req, res, next) {
  const token = readCookie(req, cookieName(req))
  if (token && token.length <= 100) {
    req.sessionHash = hashToken(token)
    const row = await one(
      `SELECT u.id, u.username, u.totp_secret IS NOT NULL AS totp, s.mfa,
              s.last_seen_at < now() - interval '5 minutes' AS stale
       FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now() AND s.last_seen_at > now() - $2::interval`,
      [req.sessionHash, `${IDLE_DAYS} days`])
    if (row) {
      const { stale, ...captain } = row
      req.captain = captain
      if (stale) await query('UPDATE admin_sessions SET last_seen_at = now() WHERE token_hash = $1', [req.sessionHash])
    }
  }
  next()
}

export function requireCaptain(req, res, next) {
  if (!req.captain) return next(httpError(401, 'Hay que iniciar sesión en la consola del capitán.'))
  next()
}

// Token CSRF: un HMAC de la sesión. El panel lo recibe al entrar (y en GET /auth) y lo manda en la cabecera
// X-CSRF-Token; otra web no puede leerlo ni poner esa cabecera sin CORS, que el panel no tiene.
export const csrfFor = async (sessionHash) =>
  createHmac('sha256', await serverSecret()).update(`csrf|${sessionHash}`).digest('base64url')

export async function requireCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !req.captain) return next()
  const sent = Buffer.from(String(req.headers['x-csrf-token'] || ''))
  const expected = Buffer.from(await csrfFor(req.sessionHash))
  if (sent.length !== expected.length || !timingSafeEqual(sent, expected)) {
    return next(httpError(403, 'La consola no ha podido confirmar que esta acción sea tuya. Recarga la página y vuelve a probar.'))
  }
  next()
}

export const destroySession = (req) => req.sessionHash && query('DELETE FROM admin_sessions WHERE token_hash = $1', [req.sessionHash])
export const destroyOtherSessions = (req) =>
  query('DELETE FROM admin_sessions WHERE user_id = $1 AND token_hash <> $2', [req.captain.id, req.sessionHash])

export async function listSessions(req) {
  const rows = await many(
    `SELECT token_hash, user_agent, mfa, created_at, last_seen_at, ip_hash FROM admin_sessions
     WHERE user_id = $1 AND expires_at > now() AND last_seen_at > now() - $2::interval
     ORDER BY last_seen_at DESC`, [req.captain.id, `${IDLE_DAYS} days`])
  return rows.map(({ token_hash: hash, ip_hash: ip, ...s }) => ({
    ...s, id: hash.slice(0, 16), current: hash === req.sessionHash, sender: ip ? ip.slice(0, 6) : null,
  }))
}

export async function closeSession(req, id) {
  const r = await query('DELETE FROM admin_sessions WHERE user_id = $1 AND left(token_hash, 16) = $2 RETURNING token_hash',
    [req.captain.id, String(id)])
  return r.rows.some((s) => s.token_hash === req.sessionHash)
}

/* ------------------------------------------------------- registro de accesos */

// Apunta un intento de entrar y devuelve su id.
export async function logLogin(req, { userId = null, username = '', outcome }) {
  const { id } = await one(
    'INSERT INTO admin_login_events (user_id, username, outcome, ip_hash, user_agent) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [userId, String(username || '').slice(0, 80), outcome, await ipHash(req.ip), String(req.headers['user-agent'] || '').slice(0, 200)])
  if (Math.random() < 0.02) await pruneLoginEvents()
  return id
}
// El segundo paso completa la línea que abrió la contraseña. Así, un password_ok suelto en el registro siempre
// quiere decir lo mismo: alguien ha acertado la contraseña y no ha pasado del código.
export const completeLogin = (eventId, outcome) => query(
  "UPDATE admin_login_events SET outcome = $2, created_at = now() WHERE id = $1 AND outcome = 'password_ok'", [eventId, outcome])
// 90 días; y de los fallos, solo los últimos 5000, para que un ataque largo no llene el disco.
export const pruneLoginEvents = () => query(
  `DELETE FROM admin_login_events WHERE created_at < now() - interval '90 days'
   OR (outcome IN ('bad_password', 'bad_code', 'blocked') AND id <= (SELECT max(id) - 5000 FROM admin_login_events))`)

// ¿Ha entrado bien esta cuenta desde esta IP en los últimos 90 días?
export const knownSender = async (req, username) => !!(await one(
  "SELECT 1 AS ok FROM admin_login_events WHERE username = $1 AND ip_hash = $2 AND outcome IN ('ok', 'ok_recovery') LIMIT 1",
  [username, await ipHash(req.ip)]))

export const loginEvents = async (limit = 30) => (await many(
  `SELECT id, username, outcome, ip_hash, user_agent, created_at FROM admin_login_events
   ORDER BY created_at DESC, id DESC LIMIT $1`, [limit])).map(({ ip_hash: ip, ...e }) => ({ ...e, sender: ip ? ip.slice(0, 6) : null }))

/* ------------------------------------------------ verificación en dos pasos */

// Tras la contraseña buena, si hay TOTP, el panel recibe este reto firmado (5 minutos) en vez de la sesión:
// cuenta, caducidad y línea del registro de accesos.
const CHALLENGE_MS = 5 * 60_000
const challengeMac = async (body) => createHmac('sha256', await serverSecret()).update(`login2|${body}`).digest('base64url')

export async function loginChallenge(userId, eventId) {
  const body = `${userId}.${Date.now() + CHALLENGE_MS}.${eventId}`
  return `${body}.${await challengeMac(body)}`
}

export async function checkLoginChallenge(challenge) {
  const parts = String(challenge || '').split('.')
  if (parts.length === 4) {
    const mac = Buffer.from(parts[3])
    const expected = Buffer.from(await challengeMac(parts.slice(0, 3).join('.')))
    if (mac.length === expected.length && timingSafeEqual(mac, expected) && Number(parts[1]) > Date.now()) {
      return { userId: Number(parts[0]), eventId: Number(parts[2]) }
    }
  }
  throw httpError(401, 'El inicio de sesión ha caducado: vuelve a escribir la contraseña.')
}

// Sin el secreto del servidor a propósito: los códigos de recuperación tienen que seguir valiendo aunque cambie
// APP_SECRET. Son aleatorios y de un solo uso, y quien leyera la base de datos ya tendría la clave TOTP.
const recoveryHash = (code) => createHash('sha256').update(`recovery|${normalizeRecoveryCode(code)}`).digest('hex')

async function replaceRecoveryCodes(client, userId) {
  const codes = Array.from({ length: 10 }, newRecoveryCode)
  await client.query('DELETE FROM admin_recovery_codes WHERE user_id = $1', [userId])
  await client.query('INSERT INTO admin_recovery_codes (user_id, code_hash) SELECT $1, unnest($2::text[])', [userId, codes.map(recoveryHash)])
  return codes
}
export const newRecoveryCodes = (userId) => tx((client) => replaceRecoveryCodes(client, userId))

export const recoveryLeft = async (userId) =>
  (await one('SELECT count(*)::int AS n FROM admin_recovery_codes WHERE user_id = $1 AND used_at IS NULL', [userId])).n

// Paso 1 de la activación: clave nueva, guardada como pendiente hasta que llegue un código bueno.
export async function startTotpSetup(userId, username) {
  const secret = newSecret()
  await query('UPDATE admin_users SET totp_pending = $2 WHERE id = $1', [userId, secret])
  return { secret, uri: otpauthUri(secret, username) }
}

// Paso 2: con un código de la app, la clave pendiente pasa a ser la buena. Devuelve los códigos de recuperación.
export async function confirmTotpSetup(userId, code) {
  const user = await one('SELECT totp_pending FROM admin_users WHERE id = $1', [userId])
  if (!user?.totp_pending) throw httpError(400, 'Primero genera la clave nueva.')
  const step = matchTotp(user.totp_pending, code)
  if (step === null) return null
  // Todo o nada: que no quede activada sin haber dado los códigos de recuperación.
  return tx(async (client) => {
    await client.query('UPDATE admin_users SET totp_secret = $2, totp_pending = NULL, totp_last_step = $3 WHERE id = $1', [userId, user.totp_pending, step])
    return replaceRecoveryCodes(client, userId)
  })
}

// Comprueba (y gasta) un código: el de la app o uno de recuperación. Devuelve 'totp', 'recovery' o null.
export async function useSecondFactor(userId, code) {
  const user = await one('SELECT totp_secret, totp_last_step FROM admin_users WHERE id = $1', [userId])
  if (!user?.totp_secret) return null
  const step = matchTotp(user.totp_secret, code, { after: user.totp_last_step })
  if (step !== null) {
    // Si llegan dos peticiones con el mismo código a la vez, solo una lo gasta.
    const r = await query(
      'UPDATE admin_users SET totp_last_step = $2 WHERE id = $1 AND (totp_last_step IS NULL OR totp_last_step < $2)', [userId, step])
    return r.rowCount ? 'totp' : null
  }
  if (looksLikeRecoveryCode(code)) {
    const r = await query(
      'UPDATE admin_recovery_codes SET used_at = now() WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL',
      [userId, recoveryHash(code)])
    if (r.rowCount) return 'recovery'
  }
  return null
}

export async function disableTotp(userId) {
  await query('UPDATE admin_users SET totp_secret = NULL, totp_pending = NULL, totp_last_step = NULL WHERE id = $1', [userId])
  await query('DELETE FROM admin_recovery_codes WHERE user_id = $1', [userId])
}

export async function captainInfo(captain) {
  return { username: captain.username, totp: !!captain.totp, recovery_left: captain.totp ? await recoveryLeft(captain.id) : 0 }
}
