// Rutas de la API v1. Pública (solo lectura + enviar comentarios) y /admin (detrás del inicio de sesión).
// Documentación con ejemplos en API.md.
import express from 'express'
import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { one, many, query } from './db.js'
import { httpError, page, list, bool } from './lib/http.js'
import * as catalog from './catalog.js'
import * as blog from './blog.js'
import { lookup } from './lookup.js'
import {
  attachCaptain, requireCaptain, requireCsrf, verifyPassword, needsRehash, hashPassword, dummyHash, setPassword,
  createSession, cookieHeader, hashToken, csrfFor, destroySession, destroyOtherSessions, listSessions, closeSession,
  hasCaptain, captainInfo, logLogin, completeLogin, loginEvents, knownSender, loginChallenge, checkLoginChallenge, useSecondFactor,
  startTotpSetup, confirmTotpSetup, newRecoveryCodes, disableTotp,
} from './auth.js'
import {
  sameOrigin, tooMany, limited, clearFailures, commentToken, checkCommentToken, ipHash, ipKey, fold,
  getBlocklist, setBlocklist,
} from './guard.js'

const PENDING_MESSAGE = 'Gracias. Tu comentario aparecerá en cuanto el capitán lo revise.'

// Límites del inicio de sesión. Solo cuentan los fallos: entrar bien no gasta intentos.
const WINDOW = 15 * 60 * 1000
const HOUR = 60 * 60 * 1000
const LIMITS = {
  perIp: 8, // contraseñas (o códigos) malos desde una IP, o un /64 de IPv6, en 15 minutos
  passwordPerAccount: 50, // contraseñas malas contra una cuenta en una hora, desde donde sea
  codePerAccount: 10, // códigos malos contra una cuenta en una hora, desde donde sea
  settings: 5, // contraseña o código mal escritos en Ajustes, en 15 minutos
  totpSetup: 20, // códigos malos al activar la verificación: quien los manda ya tiene la clave delante
}
// Desde una IP por la que esa cuenta ya ha entrado solo cuenta el límite de la IP. Si no, cualquiera podría
// dejar fuera al capitán fallando adrede una y otra vez.
async function loginLimits(req, kind, username) {
  const perIp = [`${kind}:${ipKey(req.ip)}`, LIMITS.perIp, WINDOW]
  if (await knownSender(req, username)) return [perIp]
  return [perIp, [`${kind}-account:${fold(username)}`, LIMITS[`${kind}PerAccount`], HOUR]]
}

export function apiRouter({ uploadsDir }) {
  const api = express.Router()
  api.use(attachCaptain)
  // Sin sesión no hace falta mandar nada grande (un comentario son 5000 caracteres); las entradas del panel, sí.
  const smallBody = express.json({ limit: '64kb' })
  const largeBody = express.json({ limit: '5mb' })
  api.use((req, res, next) => (req.captain ? largeBody : smallBody)(req, res, next))
  api.use((req, res, next) => { req.body ??= {}; next() }) // Express 5 no lo rellena si no llega cuerpo

  // Las respuestas públicas se pueden cachear un poco (Astro, CDN); las del panel nunca.
  const cache = (seconds) => (req, res, next) => {
    res.setHeader('Cache-Control', req.captain ? 'private, no-store' : `public, max-age=${seconds}, stale-while-revalidate=${seconds * 5}`)
    next()
  }

  const itemFilters = (q) => ({
    kinds: list(q.kind), statuses: list(q.status), tags: list(q.tag), q: q.q, featured: bool(q.featured),
    collection: q.collection, year: q.year, sort: q.sort, external: q.external, rated: bool(q.rated), review: bool(q.review),
  })

  /* ------------------------------------------------------------ pública */

  api.get('/', (req, res) => res.json({
    name: 'Malkevnia · catálogo y bitácora', version: 1, docs: 'packages/catalogo/API.md',
    kinds: catalog.KIND_LABELS, statuses: catalog.STATUS_LABELS,
  }))

  api.get('/stats', cache(60), async (req, res) => {
    res.json({ ...(await catalog.catalogStats()), blog: await blog.blogStats() })
  })

  api.get('/items', cache(60), async (req, res) => {
    res.json(await catalog.listItems({ ...itemFilters(req.query), ...page(req.query) }))
  })
  api.get('/items/:kind/:slug', cache(60), async (req, res) => {
    res.json(await catalog.getItem({ kind: req.params.kind, slug: req.params.slug }))
  })

  api.get('/collections', cache(60), async (req, res) => res.json({ collections: await catalog.listCollections() }))
  api.get('/collections/:slug', cache(60), async (req, res) => {
    res.json(await catalog.getCollection({ slug: req.params.slug }, page(req.query, { def: 5000, max: 5000 })))
  })

  api.get('/tags', cache(300), async (req, res) => res.json({ tags: await catalog.listTags() }))

  api.get('/posts', cache(60), async (req, res) => {
    const { tag, q, year, category, item } = req.query
    res.json(await blog.listPosts({ tag, q, year, category, item, content: bool(req.query.content), ...page(req.query, { def: 12, max: 500 }) }))
  })
  api.get('/posts/archive', cache(300), async (req, res) => res.json({ years: await blog.archive() }))
  api.get('/posts/resolve', cache(300), async (req, res) => res.json(await blog.resolvePath(req.query.path)))
  api.get('/posts/:slug', cache(60), async (req, res) => res.json(await blog.getPost({ slug: req.params.slug })))

  api.get('/posts/:slug/comments', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.json({ ...(await blog.publicComments(req.params.slug)), token: await commentToken(req.params.slug) })
  })
  // Va antes de sameOrigin a propósito: el formulario vive en las páginas de Astro (en desarrollo, en otro
  // origen). Lo protegen el token firmado del GET, el campo trampa y los límites por remitente.
  api.post('/posts/:slug/comments', async (req, res) => {
    if (tooMany(`comment:${ipKey(req.ip)}`, 5, 10 * 60 * 1000)) throw httpError(429, 'Demasiados comentarios seguidos. Prueba dentro de un rato.')
    // Campo trampa: invisible para personas; si llega relleno es un bot. Se le dice que ha ido bien.
    if (req.body.url_trampa) return res.status(201).json({ status: 'pending', message: PENDING_MESSAGE })
    await checkCommentToken(req.params.slug, req.body.token)
    // Lo que parece spam se guarda como tal (con el motivo) para revisarlo; al visitante se le dice lo mismo.
    const row = await blog.addComment(req.params.slug, req.body, { ipHash: await ipHash(req.ip) })
    res.status(201).json({ id: row.id, status: 'pending', message: PENDING_MESSAGE })
  })

  /* ------------------------------------------------------------- sesión */

  api.use(sameOrigin)
  const noStore = (req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next() }
  api.use('/auth', noStore)

  // Abre la sesión, pone la cookie y devuelve lo que necesita el panel (incluido su token CSRF).
  async function openSession(req, res, user, { mfa }) {
    const token = await createSession(req, user.id, { mfa })
    res.setHeader('Set-Cookie', cookieHeader(req, token))
    return { configured: true, captain: await captainInfo({ id: user.id, username: user.username, totp: !!user.totp_secret }), csrf: await csrfFor(hashToken(token)) }
  }

  // En Ajustes, con la sesión abierta. Un fallo es un 400 (el 401 es «no hay sesión»).
  async function inSettings(req, what, message, check, max = LIMITS.settings) {
    const { result } = await limited([[`${what}:${req.captain.id}`, max, WINDOW]], 'Demasiados intentos. Espera unos minutos.', check)
    if (!result) throw httpError(400, message)
    return result
  }
  // Pide otra vez la contraseña antes de tocar la seguridad de la cuenta (por si alguien se encuentra la sesión abierta).
  async function reauth(req, password) {
    const user = await one('SELECT password_hash FROM admin_users WHERE id = $1', [req.captain.id])
    await inSettings(req, 'reauth', 'La contraseña actual no es correcta.', () => verifyPassword(password, user.password_hash))
  }

  api.get('/auth', async (req, res) => {
    if (!req.captain) return res.json({ configured: await hasCaptain(), captain: null })
    res.json({ configured: true, captain: await captainInfo(req.captain), csrf: await csrfFor(req.sessionHash) })
  })

  api.post('/auth/login', async (req, res) => {
    const username = String(req.body.username || 'capitan').trim().slice(0, 80)
    const user = await one('SELECT id, username, password_hash, totp_secret FROM admin_users WHERE username = $1', [username])
    // Con usuario inexistente también se calcula un argon2, para que el tiempo de respuesta no lo delate.
    const { result: valid, last } = await limited(
      await loginLimits(req, 'password', username),
      'Demasiados intentos fallidos. Espera un rato y vuelve a probar.',
      async () => (await verifyPassword(req.body.password, user?.password_hash ?? (await dummyHash()))) && !!user)
    if (!valid) {
      await logLogin(req, { userId: user?.id, username, outcome: last ? 'blocked' : 'bad_password' })
      throw httpError(401, 'Usuario o contraseña incorrectos.')
    }
    clearFailures(`password:${ipKey(req.ip)}`)
    // Las contraseñas de antes (scrypt) o con parámetros viejos se rehacen ahora que tenemos la buena.
    if (needsRehash(user.password_hash)) {
      await query('UPDATE admin_users SET password_hash = $2 WHERE id = $1', [user.id, await hashPassword(req.body.password)])
    }
    if (user.totp_secret) {
      const eventId = await logLogin(req, { userId: user.id, username, outcome: 'password_ok' })
      return res.json({ configured: true, captain: null, totp_required: true, challenge: await loginChallenge(user.id, eventId) })
    }
    const body = await openSession(req, res, user, { mfa: false })
    await logLogin(req, { userId: user.id, username, outcome: 'ok' })
    res.json(body)
  })

  // Segundo paso: { challenge, code } con el código de la app o uno de recuperación.
  api.post('/auth/login/totp', async (req, res) => {
    const { userId, eventId } = await checkLoginChallenge(req.body.challenge)
    const user = await one('SELECT id, username, totp_secret FROM admin_users WHERE id = $1', [userId])
    if (!user) throw httpError(401, 'El inicio de sesión ha caducado: vuelve a escribir la contraseña.')
    const { result: how, last } = await limited(
      await loginLimits(req, 'code', user.username),
      'Demasiados códigos incorrectos. Espera un rato y vuelve a empezar.',
      () => useSecondFactor(user.id, req.body.code))
    if (!how) {
      await logLogin(req, { userId: user.id, username: user.username, outcome: last ? 'blocked' : 'bad_code' })
      throw httpError(401, 'Código incorrecto o ya usado.')
    }
    clearFailures(`code:${ipKey(req.ip)}`)
    const body = await openSession(req, res, user, { mfa: true })
    await completeLogin(eventId, how === 'recovery' ? 'ok_recovery' : 'ok')
    res.json(body)
  })

  api.post('/auth/logout', requireCsrf, async (req, res) => {
    await destroySession(req)
    res.setHeader('Set-Cookie', cookieHeader(req, ''))
    res.json({ configured: true, captain: null })
  })

  const account = express.Router()
  api.use('/auth', requireCaptain, requireCsrf, account)

  account.post('/password', async (req, res) => {
    await reauth(req, req.body.current)
    await setPassword(req.captain.id, req.body.password, req.captain.username)
    await destroyOtherSessions(req)
    res.json({ ok: true })
  })

  // Verificación en dos pasos: setup (contraseña) → clave y QR; enable (código) → códigos de recuperación.
  account.post('/totp/setup', async (req, res) => {
    if (req.captain.totp) throw httpError(400, 'La verificación en dos pasos ya está activada.')
    await reauth(req, req.body.password)
    res.json(await startTotpSetup(req.captain.id, req.captain.username))
  })
  account.post('/totp/enable', async (req, res) => {
    const codes = await inSettings(req, 'totp-enable',
      'Ese código no coincide. Comprueba que la hora del móvil esté bien y prueba con el siguiente.',
      () => confirmTotpSetup(req.captain.id, req.body.code), LIMITS.totpSetup)
    // Las sesiones abiertas solo con contraseña se cierran; esta queda como verificada.
    await destroyOtherSessions(req)
    await query('UPDATE admin_sessions SET mfa = true WHERE token_hash = $1', [req.sessionHash])
    res.json({ recovery_codes: codes, captain: await captainInfo({ ...req.captain, totp: true }) })
  })
  account.post('/totp/disable', async (req, res) => {
    await reauth(req, req.body.password)
    await inSettings(req, 'totp-disable', 'Ese código no es correcto (o ya se usó).', () => useSecondFactor(req.captain.id, req.body.code))
    await disableTotp(req.captain.id)
    res.json({ captain: await captainInfo({ ...req.captain, totp: false }) })
  })
  account.post('/totp/recovery', async (req, res) => {
    if (!req.captain.totp) throw httpError(400, 'La verificación en dos pasos no está activada.')
    await reauth(req, req.body.password)
    const codes = await newRecoveryCodes(req.captain.id)
    res.json({ recovery_codes: codes, captain: await captainInfo(req.captain) })
  })

  account.get('/sessions', async (req, res) => res.json({ sessions: await listSessions(req) }))
  account.post('/sessions/close-others', async (req, res) => {
    const r = await destroyOtherSessions(req)
    res.json({ closed: r.rowCount })
  })
  account.delete('/sessions/:id', async (req, res) => {
    // Cerrar la sesión en la que estás es cerrar sesión.
    if (await closeSession(req, req.params.id)) res.setHeader('Set-Cookie', cookieHeader(req, ''))
    res.status(204).end()
  })
  account.get('/events', async (req, res) => res.json({ events: await loginEvents() }))

  /* -------------------------------------------------------------- panel */

  const admin = express.Router()
  api.use('/admin', requireCaptain, requireCsrf, noStore, admin)

  admin.get('/stats', async (req, res) => {
    res.json({ ...(await catalog.catalogStats({ admin: true })), blog: await blog.blogStats({ admin: true }) })
  })

  admin.get('/lookup', async (req, res) => {
    const q = String(req.query.q || '').trim()
    if (q.length < 2) return res.json({ results: [] })
    res.json({ results: await lookup(req.query.kind, q) })
  })

  // Items
  admin.get('/items', async (req, res) => {
    res.json(await catalog.listItems({ ...itemFilters(req.query), hidden: bool(req.query.hidden), ...page(req.query, { def: 50, max: 500 }) }, { admin: true }))
  })
  admin.post('/items', async (req, res) => res.status(201).json(await catalog.saveItem(null, req.body)))
  admin.get('/items/:id', async (req, res) => res.json(await catalog.getItem({ id: req.params.id }, { admin: true })))
  admin.patch('/items/:id', async (req, res) => res.json(await catalog.saveItem(Number(req.params.id), req.body)))
  admin.delete('/items/:id', async (req, res) => { await catalog.deleteItem(req.params.id); res.status(204).end() })
  admin.post('/items/:id/ratings', async (req, res) => res.json(await catalog.rateItem(Number(req.params.id), req.body)))
  admin.delete('/items/:id/ratings/:ratingId', async (req, res) => {
    await catalog.deleteRating(Number(req.params.id), Number(req.params.ratingId))
    res.json(await catalog.getItem({ id: req.params.id }, { admin: true }))
  })
  // Cambios en bloque: [{id, ...campos}] (p. ej. ocultar o etiquetar varios a la vez).
  admin.post('/items/bulk', async (req, res) => {
    const { ids, patch, action } = req.body
    if (!Array.isArray(ids) || !ids.length) throw httpError(400, 'No hay nada seleccionado.')
    if (ids.length > 1000) throw httpError(400, 'Demasiados a la vez (máximo 1000).')
    const count = action === 'delete' ? await catalog.deleteItems(ids) : await catalog.bulkUpdate(ids, patch || {})
    res.json({ ok: true, count })
  })

  // Etiquetas
  admin.get('/tags', async (req, res) => res.json({ tags: await catalog.listTags({ admin: true }) }))
  admin.post('/tags', async (req, res) => res.status(201).json(await catalog.saveTag(null, req.body)))
  admin.patch('/tags/:id', async (req, res) => res.json(await catalog.saveTag(Number(req.params.id), req.body)))
  admin.post('/tags/:id/merge', async (req, res) => { await catalog.mergeTags(Number(req.params.id), Number(req.body.into)); res.json({ ok: true }) })
  admin.delete('/tags/:id', async (req, res) => { await catalog.deleteTag(req.params.id); res.status(204).end() })

  // Colecciones
  admin.get('/collections', async (req, res) => res.json({ collections: await catalog.listCollections({ admin: true }) }))
  admin.post('/collections', async (req, res) => res.status(201).json(await catalog.saveCollection(null, req.body)))
  admin.get('/collections/:id', async (req, res) => {
    res.json(await catalog.getCollection({ id: req.params.id }, { admin: true, ...page(req.query, { def: 5000, max: 5000 }) }))
  })
  admin.patch('/collections/:id', async (req, res) => res.json(await catalog.saveCollection(Number(req.params.id), req.body)))
  admin.delete('/collections/:id', async (req, res) => { await catalog.deleteCollection(req.params.id); res.status(204).end() })
  admin.put('/collections/:id/items', async (req, res) => {
    await catalog.replaceCollectionItems(Number(req.params.id), req.body.items)
    res.json({ ok: true })
  })
  admin.post('/collections/:id/items', async (req, res) => {
    await catalog.placeItem(Number(req.params.id), req.body)
    res.status(201).json({ ok: true })
  })
  admin.delete('/collections/:id/items/:itemId', async (req, res) => {
    await catalog.unplaceItem(Number(req.params.id), Number(req.params.itemId))
    res.status(204).end()
  })

  // Posts
  admin.get('/posts', async (req, res) => {
    const { status, tag, q, year, category } = req.query
    res.json(await blog.listPosts({ status, tag, q, year, category, ...page(req.query, { def: 30, max: 500 }) }, { admin: true }))
  })
  admin.post('/posts', async (req, res) => res.status(201).json(await blog.savePost(null, req.body)))
  admin.get('/posts/:id', async (req, res) => res.json(await blog.getPost({ id: req.params.id }, { admin: true })))
  admin.patch('/posts/:id', async (req, res) => res.json(await blog.savePost(Number(req.params.id), req.body)))
  admin.delete('/posts/:id', async (req, res) => { await blog.deletePost(req.params.id); res.status(204).end() })

  // Comentarios
  admin.get('/comments', async (req, res) => {
    const { status, post_id, sender } = req.query
    res.json(await blog.adminComments({ status, post_id, sender, ...page(req.query, { def: 50 }) }))
  })
  admin.post('/comments/bulk', async (req, res) => res.json({ ok: true, count: await blog.moderateMany(req.body.ids, req.body) }))
  admin.delete('/comments/spam', async (req, res) => res.json({ ok: true, count: await blog.emptySpam() }))
  // Filtros: palabras vetadas (una por línea) y remitentes bloqueados.
  admin.get('/comments/filters', async (req, res) => res.json({ blocklist: await getBlocklist(), blocks: await blog.listBlocks() }))
  admin.put('/comments/filters', async (req, res) => res.json({ blocklist: await setBlocklist(req.body.blocklist), blocks: await blog.listBlocks() }))
  admin.delete('/comments/blocks/:sender', async (req, res) => { await blog.unblockSender(req.params.sender); res.status(204).end() })
  admin.patch('/comments/:id', async (req, res) => res.json(await blog.moderate(Number(req.params.id), req.body)))
  admin.post('/comments/:id/reply', async (req, res) => res.status(201).json(await blog.captainReply(Number(req.params.id), req.body.body)))
  admin.post('/comments/:id/block', async (req, res) => res.json(await blog.blockSender(Number(req.params.id))))
  admin.delete('/comments/:id', async (req, res) => { await blog.deleteComment(req.params.id); res.status(204).end() })

  // Imágenes: el cuerpo es el fichero tal cual (Content-Type: image/…). Devuelve la URL pública.
  const IMAGE_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' }
  admin.post('/media', express.raw({ type: Object.keys(IMAGE_EXT), limit: '15mb' }), async (req, res) => {
    const ext = IMAGE_EXT[req.headers['content-type']]
    if (!ext || !Buffer.isBuffer(req.body) || !req.body.length) throw httpError(415, 'Solo se pueden subir imágenes JPG, PNG, WebP, GIF o AVIF.')
    const now = new Date()
    const dir = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`
    mkdirSync(join(uploadsDir, dir), { recursive: true })
    const base = String(req.query.name || 'imagen').replace(/\.[^.]+$/, '').normalize('NFD').replace(/[^\w-]+/g, '-').slice(0, 40)
    const path = `${dir}/${base}-${randomBytes(4).toString('hex')}.${ext}`
    writeFileSync(join(uploadsDir, path), req.body)
    const row = await one('INSERT INTO media (path, mime, bytes, alt) VALUES ($1, $2, $3, $4) RETURNING *',
      [path, req.headers['content-type'], req.body.length, String(req.query.alt || '')])
    res.status(201).json({ ...row, url: `/uploads/${path}` })
  })
  admin.get('/media', async (req, res) => {
    const rows = await many('SELECT * FROM media ORDER BY created_at DESC LIMIT 200')
    res.json({ media: rows.map((m) => ({ ...m, url: `/uploads/${m.path}` })) })
  })

  return api
}
