// Bitácora: posts, sus etiquetas y enlaces al catálogo, y comentarios con moderación.
import { one, many, query, tx } from './db.js'
import { httpError } from './lib/http.js'
import { slugify, wordCount, excerpt } from './lib/text.js'
import { setTags, likeEscape } from './catalog.js'
import { screenComment } from './guard.js'

export const POST_STATUSES = ['draft', 'scheduled', 'published']
export const COMMENT_STATUSES = ['pending', 'visible', 'hidden', 'spam']

const TAGS = `COALESCE((SELECT json_agg(json_build_object('slug', t.slug, 'name', t.name) ORDER BY t.name)
  FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id), '[]'::json)`
const COMMENTS = `(SELECT count(*)::int FROM comments c WHERE c.post_id = p.id AND c.status = 'visible')`
// Lo que manda es la fecha, igual que en public_posts: una programada a la que ya le llegó la hora está publicada,
// y una con fecha futura todavía no ha salido.
const STATUS = `(CASE WHEN p.status = 'draft' THEN 'draft' WHEN p.published_at > now() THEN 'scheduled' ELSE 'published' END)::post_status`
const SUMMARY = `p.id, p.slug, p.title, p.description, p.cover_url, p.category, ${STATUS} AS status, p.published_at, p.updated_at,
  p.word_count, GREATEST(1, ceil(p.word_count / 200.0))::int AS reading_minutes, ${TAGS} AS tags, ${COMMENTS} AS comment_count`
// Ruta pública: la de Jekyll si la tiene; si no, /blog/AAAA/MM/DD/slug/ con la fecha de Madrid.
const PATH = `COALESCE(p.legacy_path, '/blog/' || to_char(p.published_at AT TIME ZONE 'Europe/Madrid', 'YYYY/MM/DD') || '/' || p.slug || '/')`

export async function listPosts(f = {}, { admin = false } = {}) {
  const from = admin ? 'posts p' : 'public_posts p'
  const where = []
  const params = []
  const p = (v) => { params.push(v); return `$${params.length}` }
  if (admin && f.status) {
    if (!POST_STATUSES.includes(f.status)) throw httpError(400, 'Estado no válido.')
    where.push(`${STATUS} = ${p(f.status)}::post_status`)
  }
  if (f.tag) where.push(`EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id AND t.slug = ${p(f.tag)})`)
  if (f.category) where.push(`p.category = ${p(f.category)}`)
  if (f.year) where.push(`extract(year FROM p.published_at AT TIME ZONE 'Europe/Madrid') = ${p(Number(f.year))}`)
  if (f.item) where.push(`EXISTS (SELECT 1 FROM post_items pi WHERE pi.post_id = p.id AND pi.item_id = ${p(Number(f.item))})`)
  let rank = ''
  if (f.q) {
    const q = p(String(f.q).slice(0, 200))
    const like = p(`%${likeEscape(String(f.q).trim().slice(0, 200).toLowerCase())}%`)
    where.push(`(p.search @@ websearch_to_tsquery('spanish', f_unaccent(${q})) OR f_unaccent(lower(p.title)) LIKE f_unaccent(${like}))`)
    rank = `ts_rank(p.search, websearch_to_tsquery('spanish', f_unaccent(${q}))) DESC, `
  }
  const sql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const total = (await one(`SELECT count(*)::int AS n FROM ${from} ${sql}`, params)).n
  const order = admin ? 'p.status = \'draft\' DESC, p.published_at DESC NULLS FIRST, p.updated_at DESC' : 'p.published_at DESC'
  const posts = await many(
    `SELECT ${SUMMARY}, ${PATH} AS path${f.content ? ', p.content_html' : ''} FROM ${from} ${sql}
     ORDER BY ${rank}${order} LIMIT ${p(f.limit ?? 12)} OFFSET ${p(f.offset ?? 0)}`, params)
  return { total, posts }
}

export async function getPost(where, { admin = false } = {}) {
  const from = admin ? 'posts p' : 'public_posts p'
  const byId = where.id != null
  const post = await one(
    `SELECT ${SUMMARY}, ${PATH} AS path, p.content_html, p.allow_comments, p.legacy_path, p.aliases
       ${admin ? ', p.content_json, p.created_at' : ''}
     FROM ${from} WHERE ${byId ? 'p.id = $1' : 'p.slug = $1'}`, [byId ? Number(where.id) : where.slug])
  if (!post) throw httpError(404, 'Esa entrada no existe.')
  post.items = await many(
    `SELECT i.id, i.kind, i.slug, i.title, i.creator, i.year, i.cover_url, i.color, i.rating, i.status
     FROM post_items pi JOIN items i ON i.id = pi.item_id WHERE pi.post_id = $1 ${admin ? '' : 'AND NOT i.hidden'}
     ORDER BY i.title`, [post.id])
  if (!admin) {
    const nav = (dir) => one(
      `SELECT p.slug, p.title, ${PATH} AS path FROM public_posts p
       WHERE (p.published_at, p.id) ${dir === 'prev' ? '<' : '>'} ($1, $2)
       ORDER BY p.published_at ${dir === 'prev' ? 'DESC' : 'ASC'}, p.id ${dir === 'prev' ? 'DESC' : 'ASC'} LIMIT 1`,
      [post.published_at, post.id])
    post.prev = await nav('prev')
    post.next = await nav('next')
  }
  return post
}

// Resuelve una URL antigua (Jekyll o WordPress) a la entrada que le corresponde.
export async function resolvePath(path) {
  const clean = '/' + String(path || '').replace(/^https?:\/\/[^/]+/, '').replace(/^\/+/, '')
  const withSlash = clean.endsWith('/') ? clean : `${clean}/`
  const row = await one(
    `SELECT p.slug, ${PATH} AS path FROM public_posts p
     WHERE ${PATH} = $1 OR p.legacy_path = $1 OR $1 = ANY(p.aliases) OR $2 = ANY(p.aliases) LIMIT 1`, [withSlash, clean])
  if (!row) throw httpError(404, 'Esa dirección no lleva a ninguna entrada.')
  return { ...row, redirect: row.path !== withSlash }
}

export async function archive() {
  return many(
    `SELECT extract(year FROM published_at AT TIME ZONE 'Europe/Madrid')::int AS year, count(*)::int AS posts
     FROM public_posts GROUP BY 1 ORDER BY 1 DESC`)
}

export async function savePost(id, body) {
  const newId = await tx(async (client) => {
    const cur = id == null ? null : (await client.query('SELECT * FROM posts WHERE id = $1', [id])).rows[0]
    if (id != null && !cur) throw httpError(404, 'Esa entrada no existe.')
    const data = {}
    if ('title' in body || !cur) {
      data.title = String(body.title ?? '').trim()
      if (!data.title) throw httpError(400, 'La entrada necesita un título.')
    }
    if ('description' in body) data.description = String(body.description ?? '')
    if ('content_html' in body) {
      data.content_html = String(body.content_html ?? '')
      data.word_count = wordCount(data.content_html)
    }
    // Sin entradilla, se saca del principio del texto.
    if (data.content_html && !(data.description ?? cur?.description)) data.description = excerpt(data.content_html)
    if ('content_json' in body) data.content_json = body.content_json ?? null
    if ('cover_url' in body) data.cover_url = body.cover_url || null
    if ('category' in body) data.category = String(body.category || 'Bitácora')
    if ('allow_comments' in body) data.allow_comments = !!body.allow_comments
    if ('aliases' in body) data.aliases = (body.aliases || []).map(String).filter(Boolean)
    const status = body.status ?? cur?.status ?? 'draft'
    if (!POST_STATUSES.includes(status)) throw httpError(400, 'Estado no válido.')
    let publishedAt = 'published_at' in body ? (body.published_at ? new Date(body.published_at) : null) : cur?.published_at ?? null
    if (publishedAt && Number.isNaN(publishedAt.getTime())) throw httpError(400, 'Fecha de publicación no válida.')
    if (status === 'published' && !publishedAt) publishedAt = new Date()
    if (status === 'scheduled' && !publishedAt) throw httpError(400, 'Para programarla hace falta fecha y hora.')
    data.status = status === 'draft' ? 'draft' : publishedAt > new Date() ? 'scheduled' : 'published'
    data.published_at = publishedAt
    if (body.slug || !cur) {
      const base = slugify(body.slug || data.title, 120)
      let slug = base
      for (let i = 2; ; i++) {
        const row = (await client.query('SELECT id FROM posts WHERE slug = $1', [slug])).rows[0]
        if (!row || row.id === cur?.id) break
        slug = `${base}-${i}`
      }
      data.slug = slug
    }
    // Si ya estaba en la web y cambia de dirección, la vieja redirige a la nueva.
    if (cur && data.slug && data.slug !== cur.slug && cur.status !== 'draft') {
      const own = `/bitacora/${data.slug}/`
      const old = `/bitacora/${cur.slug}/`
      data.aliases = [...(data.aliases ?? cur.aliases).filter((a) => a !== own && a !== old), old]
    }
    const keys = Object.keys(data)
    const vals = keys.map((k) => data[k])
    let postId
    if (cur) {
      await client.query(`UPDATE posts SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1`, [id, ...vals])
      postId = cur.id
    } else {
      postId = (await client.query(
        `INSERT INTO posts (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, vals)).rows[0].id
    }
    if (Array.isArray(body.tags)) await setTags(client, 'post_tags', 'post_id', postId, body.tags)
    if (Array.isArray(body.item_ids)) {
      await client.query('DELETE FROM post_items WHERE post_id = $1', [postId])
      for (const itemId of body.item_ids) {
        await client.query('INSERT INTO post_items (post_id, item_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [postId, Number(itemId)])
      }
    }
    return postId
  })
  return getPost({ id: newId }, { admin: true })
}

export async function deletePost(id) {
  const r = await query('DELETE FROM posts WHERE id = $1', [id])
  if (!r.rowCount) throw httpError(404, 'Esa entrada no existe.')
}

/* ------------------------------------------------------------ comentarios */

const PUBLIC_COMMENT = 'c.id, c.parent_id, c.author, c.website, c.body, c.is_captain, c.created_at'
// Topes que sobreviven a un reinicio (los de por IP de routes.js viven en memoria).
const WAITING_PER_SENDER = 10 // comentarios sin aprobar de un mismo remitente en 24 horas
const PER_POST_PER_HOUR = 30 // comentarios nuevos en una entrada en una hora, de todo el mundo

// Fuera caracteres de control, los de ancho cero que sirven para colar palabras vetadas y los que invierten
// la dirección del texto (con ellos se disfraza un enlace). Los saltos de línea se respetan.
const cleanText = (s) => String(s ?? '').normalize('NFC').replace(/\r\n?/g, '\n')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B\u2060\uFEFF\u202A-\u202E\u2066-\u2069]/g, '')

function cleanWebsite(website) {
  website = cleanText(website).trim()
  if (!website) return null
  let url = null
  try { url = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`) } catch {}
  if (!url || !['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password) {
    throw httpError(400, 'La web no parece una dirección válida (por ejemplo, https://tu-web.com).')
  }
  return url.href.slice(0, 300)
}

export async function publicComments(slug) {
  const post = await one('SELECT id, allow_comments FROM public_posts WHERE slug = $1', [slug])
  if (!post) throw httpError(404, 'Esa entrada no existe.')
  const comments = await many(
    `SELECT ${PUBLIC_COMMENT} FROM comments c WHERE c.post_id = $1 AND c.status = 'visible' ORDER BY c.created_at`, [post.id])
  return { allow_comments: post.allow_comments, comments }
}

export async function addComment(slug, { author, email, website, body, parent_id }, { ipHash }) {
  const post = await one('SELECT id, allow_comments FROM public_posts WHERE slug = $1', [slug])
  if (!post) throw httpError(404, 'Esa entrada no existe.')
  if (!post.allow_comments) throw httpError(403, 'Los comentarios de esta entrada están cerrados.')
  author = cleanText(author).replace(/\s+/g, ' ').trim().slice(0, 80)
  body = cleanText(body).replace(/[ \t]+$/gm, '').replace(/\n{4,}/g, '\n\n\n').trim()
  if (!author) throw httpError(400, 'Dinos cómo te llamas.')
  if (!body) throw httpError(400, 'El comentario está vacío.')
  if (body.length > 5000) throw httpError(400, 'El comentario es demasiado largo (máximo 5000 caracteres).')
  website = cleanWebsite(website)
  let parent = null
  if (parent_id) {
    parent = await one("SELECT id FROM comments WHERE id = $1 AND post_id = $2 AND status = 'visible'", [Number(parent_id) || 0, post.id])
    if (!parent) throw httpError(400, 'El comentario al que respondes no existe.')
  }
  if (ipHash) {
    const mine = await one(
      `SELECT count(*) FILTER (WHERE status IN ('pending', 'spam'))::int AS waiting,
              coalesce(bool_or(post_id = $2 AND lower(body) = lower($3)), false) AS repeated
       FROM comments WHERE ip_hash = $1 AND created_at > now() - interval '24 hours'`, [ipHash, post.id, body])
    if (mine.repeated) throw httpError(409, 'Ese comentario ya está enviado: aparecerá en cuanto el capitán lo revise.')
    if (mine.waiting >= WAITING_PER_SENDER) {
      throw httpError(429, 'Tienes varios comentarios esperando revisión. Vuelve cuando el capitán los haya leído.')
    }
  }
  const lastHour = await one(
    "SELECT count(*)::int AS n FROM comments WHERE post_id = $1 AND NOT is_captain AND created_at > now() - interval '1 hour'", [post.id])
  if (lastHour.n >= PER_POST_PER_HOUR) throw httpError(429, 'Esta entrada está recibiendo muchos comentarios. Prueba dentro de un rato.')

  let { status, reason } = await screenComment({ author, body, website, ipHash })
  // El mismo texto largo desde otro remitente en la última semana: huele a campaña de spam.
  if (status !== 'spam' && body.length >= 80) {
    const copy = await one(
      "SELECT 1 AS c FROM comments WHERE lower(body) = lower($1) AND ip_hash IS DISTINCT FROM $2 AND created_at > now() - interval '7 days' LIMIT 1",
      [body, ipHash ?? null])
    if (copy) [status, reason] = ['spam', 'mismo texto que otro comentario']
  }
  return one(
    `INSERT INTO comments (post_id, parent_id, author, email, website, body, status, ip_hash, spam_reason)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id, status, created_at`,
    [post.id, parent?.id ?? null, author, email ? cleanText(email).trim().slice(0, 200) || null : null, website, body, status,
      ipHash ?? null, status === 'spam' ? reason : null])
}

export async function adminComments({ status, post_id, sender, limit = 50, offset = 0 } = {}) {
  const where = []
  const params = []
  const p = (v) => { params.push(v); return `$${params.length}` }
  if (status) {
    if (!COMMENT_STATUSES.includes(status)) throw httpError(400, 'Estado no válido.')
    where.push(`c.status = ${p(status)}::comment_status`)
  }
  if (post_id) where.push(`c.post_id = ${p(Number(post_id))}`)
  if (sender) where.push(`c.ip_hash LIKE ${p(`${String(sender).replace(/[^0-9a-f]/g, '')}%`)}`)
  const sql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const total = (await one(`SELECT count(*)::int AS n FROM comments c ${sql}`, params)).n
  const comments = await many(
    `SELECT c.*, p.slug AS post_slug, p.title AS post_title,
            pc.author AS parent_author, left(pc.body, 160) AS parent_body,
            (SELECT count(*)::int FROM comments s WHERE s.ip_hash = c.ip_hash) AS sender_total,
            EXISTS (SELECT 1 FROM comment_blocks b WHERE b.ip_hash = c.ip_hash) AS sender_blocked
     FROM comments c JOIN posts p ON p.id = c.post_id LEFT JOIN comments pc ON pc.id = c.parent_id ${sql}
     ORDER BY c.created_at DESC LIMIT ${p(limit)} OFFSET ${p(offset)}`, params)
  const counts = Object.fromEntries((await many('SELECT status, count(*)::int AS n FROM comments GROUP BY status')).map((r) => [r.status, r.n]))
  return { total, comments, counts }
}

export async function moderate(id, { status, body }) {
  const sets = []
  const params = [id]
  if (status) {
    if (!COMMENT_STATUSES.includes(status)) throw httpError(400, 'Estado no válido.')
    params.push(status); sets.push(`status = $${params.length}::comment_status`)
  }
  if (body != null) { params.push(String(body)); sets.push(`body = $${params.length}`) }
  if (!sets.length) throw httpError(400, 'Nada que cambiar.')
  const row = await one(`UPDATE comments SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params)
  if (!row) throw httpError(404, 'Ese comentario no existe.')
  return row
}

// Varios a la vez desde la cola: { ids, status } o { ids, action: 'delete' }. Devuelve cuántos ha tocado.
export async function moderateMany(ids, { status, action } = {}) {
  ids = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter(Number.isSafeInteger))]
  if (!ids.length) throw httpError(400, 'No hay nada seleccionado.')
  if (ids.length > 500) throw httpError(400, 'Demasiados a la vez (máximo 500).')
  if (action === 'delete') return (await query('DELETE FROM comments WHERE id = ANY($1::bigint[])', [ids])).rowCount
  if (!COMMENT_STATUSES.includes(status)) throw httpError(400, 'Estado no válido.')
  return (await query('UPDATE comments SET status = $2::comment_status WHERE id = ANY($1::bigint[])', [ids, status])).rowCount
}

export async function captainReply(id, body, author = 'Malkev') {
  const parent = await one('SELECT id, post_id FROM comments WHERE id = $1', [id])
  if (!parent) throw httpError(404, 'Ese comentario no existe.')
  body = String(body ?? '').trim()
  if (!body) throw httpError(400, 'La respuesta está vacía.')
  // Responder a un comentario lo aprueba: no tiene sentido una respuesta visible a algo oculto.
  await query("UPDATE comments SET status = 'visible' WHERE id = $1", [id])
  return one(
    `INSERT INTO comments (post_id, parent_id, author, body, status, is_captain)
     VALUES ($1, $2, $3, $4, 'visible', true) RETURNING *`, [parent.post_id, parent.id, author, body])
}

export const deleteComment = (id) => query('DELETE FROM comments WHERE id = $1', [id])

// Bloquear al remitente de un comentario: lo que mande a partir de ahora entra como spam, y lo que tenga
// pendiente pasa a spam. Se identifica por la huella de su IP (no se guarda la IP).
export async function blockSender(commentId) {
  const c = await one('SELECT ip_hash, author FROM comments WHERE id = $1', [commentId])
  if (!c) throw httpError(404, 'Ese comentario no existe.')
  if (!c.ip_hash) throw httpError(400, 'Ese comentario no tiene remitente que bloquear.')
  await query('INSERT INTO comment_blocks (ip_hash, note) VALUES ($1, $2) ON CONFLICT (ip_hash) DO NOTHING', [c.ip_hash, c.author.slice(0, 80)])
  const moved = await query(
    "UPDATE comments SET status = 'spam', spam_reason = 'remitente bloqueado' WHERE ip_hash = $1 AND status = 'pending'", [c.ip_hash])
  return { sender: c.ip_hash, moved: moved.rowCount }
}

export async function unblockSender(sender) {
  const r = await query('DELETE FROM comment_blocks WHERE ip_hash = $1', [String(sender)])
  if (!r.rowCount) throw httpError(404, 'Ese remitente no estaba bloqueado.')
}

export const listBlocks = () => many(
  `SELECT b.ip_hash, b.note, b.created_at, (SELECT count(*)::int FROM comments c WHERE c.ip_hash = b.ip_hash) AS comments
   FROM comment_blocks b ORDER BY b.created_at DESC`)

export const emptySpam = async () => (await query("DELETE FROM comments WHERE status = 'spam'")).rowCount

export async function blogStats({ admin = false } = {}) {
  return one(
    `SELECT (SELECT count(*)::int FROM public_posts) AS published,
            ${admin ? `(SELECT count(*)::int FROM posts WHERE status = 'draft') AS drafts,
            (SELECT count(*)::int FROM posts WHERE status <> 'draft' AND published_at > now()) AS scheduled,
            (SELECT count(*)::int FROM comments WHERE status = 'pending') AS pending_comments,` : ''}
            (SELECT count(*)::int FROM comments c JOIN public_posts p ON p.id = c.post_id WHERE c.status = 'visible') AS comments`)
}
