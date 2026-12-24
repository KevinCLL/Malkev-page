// Cliente de la API v1 para el panel. La sesión va en una cookie HttpOnly: aquí no se toca ese token.
// Lo único que guarda es el token CSRF de la sesión (en memoria), que acompaña a todo lo que no es GET.
import { reactive, ref } from 'vue'

export const session = reactive({ loaded: false, configured: true, captain: null, csrf: '' })
// Comentarios por revisar: lo enseña el menú y lo pone al día la cola al moderar.
export const pendingComments = ref(0)

const BASE = '/api/v1'

async function request(method, url, body, retried = false) {
  const init = { method, headers: {}, credentials: 'same-origin' }
  if (body instanceof Blob) {
    init.body = body
    init.headers['Content-Type'] = body.type
  } else if (body !== undefined) {
    init.body = JSON.stringify(body)
    init.headers['Content-Type'] = 'application/json'
  }
  if (method !== 'GET' && session.csrf) init.headers['X-CSRF-Token'] = session.csrf
  const res = await fetch(BASE + url, init).catch(() => { throw new Error('Sin conexión con el servidor. Prueba otra vez en un momento.') })
  if (res.status === 204) return null
  const data = await res.json().catch(() => ({}))
  if (res.status === 401 && !url.startsWith('/auth/login')) Object.assign(session, { captain: null, csrf: '' })
  // El token va ligado a la sesión: si se ha entrado otra vez en otra pestaña, se pide el nuevo y se repite una vez.
  if (res.status === 403 && method !== 'GET' && session.captain && !retried) {
    await api.auth()
    if (session.captain) return request(method, url, body, true)
  }
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`)
  return data
}

export const qs = (params = {}) => {
  const s = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) continue
    s.set(k, Array.isArray(v) ? v.join(',') : v)
  }
  const out = s.toString()
  return out ? `?${out}` : ''
}

export const api = {
  get: (url) => request('GET', url),
  auth: async () => Object.assign(session, { csrf: '' }, await request('GET', '/auth'), { loaded: true }),
  // Si la cuenta tiene verificación en dos pasos, devuelve { totp_required, challenge } y aún no hay sesión.
  login: async (username, password) => {
    const r = await request('POST', '/auth/login', { username, password })
    if (!r.totp_required) Object.assign(session, r)
    return r
  },
  loginCode: async (challenge, code) => Object.assign(session, await request('POST', '/auth/login/totp', { challenge, code })),
  logout: async () => Object.assign(session, await request('POST', '/auth/logout', {}), { csrf: '' }),
  changePassword: (current, password) => request('POST', '/auth/password', { current, password }),
  totpSetup: (password) => request('POST', '/auth/totp/setup', { password }),
  totpEnable: (code) => withCaptain(request('POST', '/auth/totp/enable', { code })),
  totpDisable: (password, code) => withCaptain(request('POST', '/auth/totp/disable', { password, code })),
  totpRecovery: (password) => withCaptain(request('POST', '/auth/totp/recovery', { password })),
  sessions: () => request('GET', '/auth/sessions'),
  closeSession: (id) => request('DELETE', `/auth/sessions/${encodeURIComponent(id)}`),
  closeOtherSessions: () => request('POST', '/auth/sessions/close-others', {}),
  loginEvents: () => request('GET', '/auth/events'),

  stats: () => request('GET', '/admin/stats'),
  lookup: (kind, q) => request('GET', `/admin/lookup${qs({ kind, q })}`),

  items: (params) => request('GET', `/admin/items${qs(params)}`),
  item: (id) => request('GET', `/admin/items/${id}`),
  createItem: (data) => request('POST', '/admin/items', data),
  updateItem: (id, data) => request('PATCH', `/admin/items/${id}`, data),
  deleteItem: (id) => request('DELETE', `/admin/items/${id}`),
  rate: (id, score, review) => request('POST', `/admin/items/${id}/ratings`, { score, review }),
  deleteRating: (id, ratingId) => request('DELETE', `/admin/items/${id}/ratings/${ratingId}`),
  bulk: (ids, patch, action) => request('POST', '/admin/items/bulk', { ids, patch, action }),

  tags: () => request('GET', '/admin/tags'),
  createTag: (data) => request('POST', '/admin/tags', data),
  updateTag: (id, data) => request('PATCH', `/admin/tags/${id}`, data),
  mergeTag: (id, into) => request('POST', `/admin/tags/${id}/merge`, { into }),
  deleteTag: (id) => request('DELETE', `/admin/tags/${id}`),

  collections: () => request('GET', '/admin/collections'),
  collection: (id) => request('GET', `/admin/collections/${id}`),
  createCollection: (data) => request('POST', '/admin/collections', data),
  updateCollection: (id, data) => request('PATCH', `/admin/collections/${id}`, data),
  deleteCollection: (id) => request('DELETE', `/admin/collections/${id}`),
  setCollectionItems: (id, items) => request('PUT', `/admin/collections/${id}/items`, { items }),
  placeItem: (id, slot) => request('POST', `/admin/collections/${id}/items`, slot),
  unplaceItem: (id, itemId) => request('DELETE', `/admin/collections/${id}/items/${itemId}`),

  posts: (params) => request('GET', `/admin/posts${qs(params)}`),
  post: (id) => request('GET', `/admin/posts/${id}`),
  createPost: (data) => request('POST', '/admin/posts', data),
  updatePost: (id, data) => request('PATCH', `/admin/posts/${id}`, data),
  deletePost: (id) => request('DELETE', `/admin/posts/${id}`),

  comments: (params) => request('GET', `/admin/comments${qs(params)}`),
  moderate: (id, data) => request('PATCH', `/admin/comments/${id}`, data),
  moderateMany: (ids, data) => request('POST', '/admin/comments/bulk', { ids, ...data }),
  reply: (id, body) => request('POST', `/admin/comments/${id}/reply`, { body }),
  deleteComment: (id) => request('DELETE', `/admin/comments/${id}`),
  blockSender: (id) => request('POST', `/admin/comments/${id}/block`, {}),
  unblockSender: (sender) => request('DELETE', `/admin/comments/blocks/${encodeURIComponent(sender)}`),
  emptySpam: () => request('DELETE', '/admin/comments/spam'),
  commentFilters: () => request('GET', '/admin/comments/filters'),
  saveCommentFilters: (blocklist) => request('PUT', '/admin/comments/filters', { blocklist }),

  upload: (file) => request('POST', `/admin/media${qs({ name: file.name })}`, file),
}

// Las respuestas que cambian la cuenta traen el estado nuevo del capitán (TOTP, códigos que quedan).
async function withCaptain(promise) {
  const r = await promise
  if (r?.captain && session.captain) Object.assign(session.captain, r.captain)
  return r
}

export const KINDS = {
  boardgame: { label: 'Juegos de mesa', one: 'Juego de mesa', icon: 'dice' },
  rpg: { label: 'Rol', one: 'Libro de rol', icon: 'book' },
  film: { label: 'Películas', one: 'Película', icon: 'film' },
  series: { label: 'Series', one: 'Serie', icon: 'film' },
  book: { label: 'Libros', one: 'Libro', icon: 'book' },
  manga: { label: 'Manga', one: 'Manga', icon: 'book' },
  videogame: { label: 'Videojuegos', one: 'Videojuego', icon: 'gamepad' },
}

export const STATUSES = {
  owned: 'En la colección', wishlist: 'Lo quiero', reading: 'Leyendo', watching: 'Viendo', playing: 'Jugando',
  done: 'Terminado', paused: 'Aparcado', dropped: 'Abandonado',
}

// Estados que tienen sentido para cada tipo (el resto se puede elegir igual, pero no se sugiere).
export const STATUS_FOR = {
  boardgame: ['owned', 'wishlist', 'playing', 'done'],
  rpg: ['owned', 'wishlist', 'reading', 'playing', 'done'],
  film: ['wishlist', 'watching', 'done', 'dropped'],
  series: ['wishlist', 'watching', 'paused', 'done', 'dropped'],
  book: ['owned', 'wishlist', 'reading', 'paused', 'done', 'dropped'],
  manga: ['owned', 'wishlist', 'reading', 'paused', 'done', 'dropped'],
  videogame: ['owned', 'wishlist', 'playing', 'paused', 'done', 'dropped'],
}

// Salas de la nave que enseñan cosas del catálogo.
export const ROOMS = { 'sala-de-juegos': 'Sala de juegos', 'sala-recreativa': 'Sala recreativa', proyeccion: 'Sala de proyección', biblioteca: 'Biblioteca' }
export const COLLECTION_KINDS = { kallax: 'Kallax', shelf: 'Estantería', bookcase: 'Librería', list: 'Lista' }
export const POST_STATUSES = { draft: 'Borrador', scheduled: 'Programada', published: 'Publicada' }
export const COMMENT_STATUSES = { pending: 'Pendientes', visible: 'Visibles', hidden: 'Ocultos', spam: 'Spam' }

// ¿Están ya los seis números del código de la app? (se aceptan espacios)
export const isAppCode = (v) => /^\d{6}$/.test(v.replace(/\s/g, ''))
// plural(1, 'comentario', 'comentarios') → "1 comentario"
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

export const LOGIN_OUTCOMES = {
  ok: ['Entrada', 'ok'],
  ok_recovery: ['Entrada con código de recuperación', 'warn'],
  password_ok: ['Contraseña correcta, pero sin el código', 'warn'],
  bad_password: ['Contraseña incorrecta', 'bad'],
  bad_code: ['Código incorrecto', 'bad'],
  blocked: ['Bloqueado por demasiados fallos', 'bad'],
}

// "Mozilla/5.0 (X11; Linux x86_64) … Firefox/140.0" → "Firefox · Linux". Solo para reconocer el dispositivo.
export function deviceName(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : ua ? ua.split(/[ /]/)[0] : 'Desconocido'
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : ''
  return os ? `${browser} · ${os}` : browser
}

export const fmtDate = (d, withTime = false) => d
  ? new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}) }).format(new Date(d))
  : '—'
