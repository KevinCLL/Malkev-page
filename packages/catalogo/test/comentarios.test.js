// Comentarios moderados: lo que llega del formulario público, los filtros antispam y la cola del panel.
//   TEST_DATABASE_URL=postgres://malkevnia:malkevnia@localhost:5432/malkevnia_test npm test
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { skip, startCatalog, browser } from './helpers.js'

let ctx, captain
const SLUG = 'diario-de-a-bordo'
const OTHER = 'puerto-de-escala'

before(async () => {
  if (skip) return
  ctx = await startCatalog()
  captain = browser(ctx.base, { ip: '192.0.2.1' })
  await captain.login()
  for (const title of ['Diario de a bordo', 'Puerto de escala']) {
    const r = await captain.post('/admin/posts', { title, content_html: '<p>Rumbo estable.</p>', status: 'published', published_at: '2026-01-01T10:00:00Z' })
    assert.equal(r.status, 201)
  }
})
after(async () => { if (!skip) await ctx.close() })

// Un visitante abre la entrada (recibe el token) y manda el formulario, como hace la isla de Astro.
async function send(ip, fields = {}, { slug = SLUG, headers } = {}) {
  const visitor = browser(ctx.base, { ip })
  const { token } = (await visitor.get(`/posts/${slug}/comments`)).data
  return visitor.post(`/posts/${slug}/comments`, { author: 'Tripulante', body: 'Hola desde la cubierta', token, ...fields }, headers)
}
const queue = async (status) => (await captain.get(`/admin/comments?status=${status}&limit=200`)).data
const find = async (status, id) => (await queue(status)).comments.find((c) => c.id === id)

test('un comentario normal queda pendiente; el mismo otra vez es un duplicado', { skip }, async () => {
  const r = await send('203.0.113.1', { body: 'Qué viaje más bonito' })
  assert.equal(r.status, 201)
  assert.equal(r.data.status, 'pending')
  assert.match(r.data.message, /capitán lo revise/)
  assert.ok(await find('pending', r.data.id))
  assert.equal((await send('203.0.113.1', { body: 'Qué viaje más BONITO' })).status, 409, 'mismo remitente, mismo texto')
  assert.equal((await send('203.0.113.2', { body: 'Qué viaje más bonito' })).status, 201, 'otra persona puede decir lo mismo')
  assert.equal((await send('203.0.113.1', { body: 'Qué viaje más bonito' }, { slug: OTHER })).status, 201, 'y en otra entrada también')
})

test('campo trampa relleno: se contesta que bien, pero no se guarda nada', { skip }, async () => {
  const before = (await queue('pending')).total
  const r = await send('203.0.113.3', { body: 'Soy un bot', url_trampa: 'https://spam.example' })
  assert.equal(r.status, 201)
  assert.equal(r.data.status, 'pending')
  assert.equal((await queue('pending')).total, before)
  assert.equal((await queue('spam')).comments.filter((c) => c.body === 'Soy un bot').length, 0)
})

test('sin token, con uno falso o en una entrada cerrada no entra', { skip }, async () => {
  const v = browser(ctx.base, { ip: '203.0.113.4' })
  assert.equal((await v.post(`/posts/${SLUG}/comments`, { author: 'Bot', body: 'hola' })).status, 400)
  assert.equal((await v.post(`/posts/${SLUG}/comments`, { author: 'Bot', body: 'hola', token: '1.abc' })).status, 400)
  assert.equal((await v.post('/posts/no-existe/comments', { author: 'Bot', body: 'hola', token: '1.abc' })).status, 400)
})

test('lo que parece spam va a su pestaña con el motivo; al visitante se le dice lo mismo', { skip }, async () => {
  const link = await send('203.0.113.5', { body: 'Mira esto: https://ofertas.example/x' })
  assert.equal(link.status, 201)
  assert.equal(link.data.status, 'pending')
  assert.equal((await find('spam', link.data.id)).spam_reason, 'lleva enlaces')
  const name = await send('203.0.113.6', { author: 'compra-barato.com', body: 'Muy interesante' })
  assert.equal((await find('spam', name.data.id)).spam_reason, 'el nombre parece una web')
})

test('palabras vetadas: una por línea, sin distinguir mayúsculas ni tildes', { skip }, async () => {
  const saved = await captain.put('/admin/comments/filters', { blocklist: 'casino\n   \n  Préstamos  \n' })
  assert.equal(saved.data.blocklist, 'casino\nPréstamos')
  assert.equal((await captain.get('/admin/comments/filters')).data.blocklist, 'casino\nPréstamos')
  const a = await send('203.0.113.7', { body: 'El mejor CASÍNO de la galaxia' })
  assert.equal((await find('spam', a.data.id)).spam_reason, 'palabra vetada «casino»')
  const b = await send('203.0.113.8', { body: 'prestamos rapidos sin aval' })
  assert.equal((await find('spam', b.data.id)).spam_reason, 'palabra vetada «prestamos»')
  // Un espacio de ancho cero no sirve para colarla.
  const c = await send('203.0.113.9', { body: 'ca​sino' })
  assert.match((await find('spam', c.data.id)).spam_reason, /casino/)
  await captain.put('/admin/comments/filters', { blocklist: '' })
})

test('la web del comentarista: solo http(s), con dominio y sin usuario', { skip }, async () => {
  for (const bad of ['javascript:alert(1)', 'http://localhost', 'https://yo:clave@web.example', 'ftp://web.example']) {
    assert.equal((await send('203.0.113.10', { body: `web ${bad}`, website: bad })).status, 400, bad)
  }
  const ok = await send('203.0.113.11', { body: 'Con web', website: 'mi-web.es' })
  assert.equal((await find('pending', ok.data.id)).website, 'https://mi-web.es/')
})

test('el texto se limpia de caracteres de control y de los que dan la vuelta al texto', { skip }, async () => {
  const r = await send('203.0.113.12', { author: '  Ana ‮  de\tMarte ', body: 'Hola‮mundo\u0007\r\nadiós\n\n\n\n\n\nfin  ' })
  const c = await find('pending', r.data.id)
  assert.equal(c.author, 'Ana de Marte')
  assert.equal(c.body, 'Holamundo\nadiós\n\n\nfin')
})

test('tope de comentarios sin revisar por remitente (no se olvida al reiniciar)', { skip }, async () => {
  const { ipHash } = await import('../server/guard.js')
  const sender = await ipHash('203.0.113.80')
  const post = (await ctx.pool.query('SELECT id FROM posts WHERE slug = $1', [OTHER])).rows[0].id
  for (let i = 0; i < 10; i++) {
    await ctx.pool.query("INSERT INTO comments (post_id, author, body, status, ip_hash) VALUES ($1, 'Pesado', $2, 'pending', $3)", [post, `mensaje ${i}`, sender])
  }
  assert.equal((await send('203.0.113.80', { body: 'uno más' })).status, 429)
  assert.equal((await send('203.0.113.81', { body: 'otra persona' })).status, 201)
})

test('tope por entrada: 30 comentarios en una hora', { skip }, async () => {
  const post = (await ctx.pool.query('SELECT id FROM posts WHERE slug = $1', [OTHER])).rows[0].id
  const already = Number((await ctx.pool.query("SELECT count(*) FROM comments WHERE post_id = $1 AND created_at > now() - interval '1 hour'", [post])).rows[0].count)
  for (let i = already; i < 30; i++) {
    await ctx.pool.query("INSERT INTO comments (post_id, author, body, status, ip_hash) VALUES ($1, 'Gente', $2, 'pending', md5($2))", [post, `oleada ${i}`])
  }
  assert.equal((await send('203.0.113.82', { body: 'llego tarde' }, { slug: OTHER })).status, 429)
  assert.equal((await send('203.0.113.82', { body: 'aquí sí' })).status, 201, 'las demás entradas siguen abiertas')
})

test('el mismo texto largo desde otro remitente va a spam', { skip }, async () => {
  const long = 'Descubre la mejor manera de mejorar tu vida con nuestro método exclusivo, probado por miles de personas en todo el mundo.'
  const first = await send('203.0.113.13', { body: long })
  assert.ok(await find('pending', first.data.id))
  const copy = await send('203.0.113.14', { body: long })
  assert.equal(copy.data.status, 'pending', 'al visitante se le dice lo de siempre')
  assert.equal((await find('spam', copy.data.id)).spam_reason, 'mismo texto que otro comentario')
})

test('bloquear al remitente: lo suyo pendiente y lo que mande pasa a spam; y se puede desbloquear', { skip }, async () => {
  const ip = '203.0.113.15'
  const a = await send(ip, { author: 'Insistente', body: 'primero' })
  const b = await send(ip, { author: 'Insistente', body: 'segundo' })
  const blocked = await captain.post(`/admin/comments/${a.data.id}/block`)
  assert.equal(blocked.status, 200)
  assert.equal(blocked.data.moved, 2)
  assert.equal((await find('spam', b.data.id)).spam_reason, 'remitente bloqueado')
  const later = await send(ip, { author: 'Insistente', body: 'tercero' })
  assert.equal(later.status, 201)
  assert.equal(later.data.status, 'pending')
  const spam = await find('spam', later.data.id)
  assert.equal(spam.spam_reason, 'remitente bloqueado')
  assert.equal(spam.sender_blocked, true)
  assert.equal(spam.sender_total, 3)
  const { blocks } = (await captain.get('/admin/comments/filters')).data
  const entry = blocks.find((x) => x.note === 'Insistente')
  assert.equal(entry.comments, 3)
  assert.equal((await captain.del(`/admin/comments/blocks/${entry.ip_hash}`)).status, 204)
  assert.equal((await captain.del(`/admin/comments/blocks/${entry.ip_hash}`)).status, 404)
  const free = await send(ip, { author: 'Insistente', body: 'cuarto, ya tranquilo' })
  assert.ok(await find('pending', free.data.id))
  // Las respuestas del capitán no tienen remitente que bloquear.
  const reply = await captain.post(`/admin/comments/${free.data.id}/reply`, { body: 'Gracias' })
  assert.equal((await captain.post(`/admin/comments/${reply.data.id}/block`)).status, 400)
})

test('acciones en bloque y vaciar el spam', { skip }, async () => {
  const x = await send('203.0.113.16', { body: 'para aprobar 1' })
  const y = await send('203.0.113.17', { body: 'para aprobar 2' })
  const ok = await captain.post('/admin/comments/bulk', { ids: [x.data.id, y.data.id, y.data.id, 'nada'], status: 'visible' })
  assert.equal(ok.data.count, 2)
  const pub = (await browser(ctx.base).get(`/posts/${SLUG}/comments`)).data.comments.map((c) => c.body)
  assert.ok(pub.includes('para aprobar 1') && pub.includes('para aprobar 2'))
  assert.equal((await captain.post('/admin/comments/bulk', { ids: [x.data.id], status: 'borrado' })).status, 400)
  assert.equal((await captain.post('/admin/comments/bulk', { ids: [], status: 'visible' })).status, 400)
  assert.equal((await captain.post('/admin/comments/bulk', { ids: [x.data.id], action: 'delete' })).data.count, 1)
  const spamBefore = (await queue('spam')).total
  assert.ok(spamBefore > 0)
  assert.equal((await captain.del('/admin/comments/spam')).data.count, spamBefore)
  assert.equal((await queue('spam')).total, 0)
})

test('la cola da contexto: a quién responde y cuántos lleva el remitente; y se filtra por remitente', { skip }, async () => {
  const root = await send('203.0.113.18', { author: 'Lía', body: 'Pregunta: ¿cuánto dura el viaje?' })
  await captain.patch(`/admin/comments/${root.data.id}`, { status: 'visible' })
  const v = browser(ctx.base, { ip: '203.0.113.19' })
  const { token } = (await v.get(`/posts/${SLUG}/comments`)).data
  const answer = await v.post(`/posts/${SLUG}/comments`, { author: 'Iker', body: 'Unos tres años luz', parent_id: root.data.id, token })
  const row = await find('pending', answer.data.id)
  assert.equal(row.parent_author, 'Lía')
  assert.equal(row.parent_body, 'Pregunta: ¿cuánto dura el viaje?')
  assert.equal(row.post_slug, SLUG)
  assert.equal(row.sender_total, 1)
  const mine = (await captain.get(`/admin/comments?sender=${row.ip_hash.slice(0, 8)}`)).data
  assert.deepEqual(mine.comments.map((c) => c.id), [answer.data.id])
})

test('la API pública nunca enseña correo, huella de IP ni motivo de spam', { skip }, async () => {
  const r = await send('203.0.113.20', { body: 'Con correo', email: 'yo@correo.example' })
  await captain.patch(`/admin/comments/${r.data.id}`, { status: 'visible' })
  const { comments } = (await browser(ctx.base).get(`/posts/${SLUG}/comments`)).data
  const c = comments.find((x) => x.id === r.data.id)
  assert.deepEqual(Object.keys(c).sort(), ['author', 'body', 'created_at', 'id', 'is_captain', 'parent_id', 'website'])
})

test('el formulario puede vivir en otro origen (Astro en desarrollo): no lleva CSRF', { skip }, async () => {
  const r = await send('203.0.113.21', { body: 'Desde Astro' }, { headers: { Origin: 'http://localhost:4321', 'Sec-Fetch-Site': 'cross-site' } })
  assert.equal(r.status, 201)
})

test('moderar pide sesión y el token CSRF', { skip }, async () => {
  const r = await send('203.0.113.22', { body: 'Moderar' })
  assert.equal((await browser(ctx.base).patch(`/admin/comments/${r.data.id}`, { status: 'visible' })).status, 401)
  assert.equal((await captain.patch(`/admin/comments/${r.data.id}`, { status: 'visible' }, { 'X-CSRF-Token': 'no' })).status, 403)
  assert.equal((await captain.patch(`/admin/comments/${r.data.id}`, { status: 'visible' })).status, 200)
})

test('responder a algo apartado (spam u oculto) lo aprueba: no queda una respuesta a algo que nadie ve', { skip }, async () => {
  for (const [i, status] of ['spam', 'hidden', 'pending'].entries()) {
    const { id } = (await send(`203.0.113.${240 + i}`, { body: `Mensaje que acaba en ${status}` })).data
    await captain.patch(`/admin/comments/${id}`, { status })
    assert.equal((await captain.post(`/admin/comments/${id}/reply`, { body: 'Gracias por pasar.' })).status, 201)
    const list = (await browser(ctx.base).get(`/posts/${SLUG}/comments`)).data.comments
    assert.ok(list.some((c) => c.id === id), status)
    assert.ok(list.some((c) => c.parent_id === id && c.is_captain), status)
  }
})

test('las palabras vetadas no se esquivan con letras raras ni caracteres invisibles; los emojis se respetan', { skip }, async () => {
  await captain.put('/admin/comments/filters', { blocklist: 'casino' })
  const tricks = ['Prueba el ｃａｓｉｎｏ nuevo', 'Prueba el ca\u200Bsino nuevo', 'Prueba el ca\u200Dsino nuevo', 'Prueba el 𝐜𝐚𝐬𝐢𝐧𝐨 nuevo']
  for (const [i, body] of tricks.entries()) {
    const { id } = (await send(`203.0.113.${250 + i}`, { body })).data
    assert.equal((await find('spam', id))?.spam_reason, 'palabra vetada «casino»', JSON.stringify(body))
  }
  const crew = 'Saludos de la tripulación 👩\u200D🚀 👨\u200D👩\u200D👧'
  const { id } = (await send('203.0.113.249', { body: crew })).data
  assert.equal((await find('pending', id)).body, crew)
  await captain.put('/admin/comments/filters', { blocklist: '' })
})
