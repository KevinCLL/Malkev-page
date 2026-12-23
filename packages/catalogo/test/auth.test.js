// Inicio de sesión del capitán: argon2id, cookies, CSRF, límites, verificación en dos pasos, sesiones y registro.
//   TEST_DATABASE_URL=postgres://malkevnia:malkevnia@localhost:5432/malkevnia_test npm test
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomBytes, scryptSync } from 'node:crypto'
import { skip, startCatalog, browser, DB_URL, PASSWORD } from './helpers.js'
import { fromBase32, hotp } from '../server/totp.js'

let ctx
before(async () => { if (!skip) ctx = await startCatalog() })
after(async () => { if (!skip) await ctx.close() })

const hashOf = async (username = 'capitan') =>
  (await ctx.pool.query('SELECT password_hash FROM admin_users WHERE username = $1', [username])).rows[0].password_hash

test('la contraseña se guarda con argon2id y las scrypt de antes se rehacen al entrar', { skip }, async () => {
  const [, algo, version, params] = (await hashOf()).split('$')
  assert.equal(algo, 'argon2id')
  assert.equal(version, 'v=19')
  assert.deepEqual(params.split(',').sort(), ['m=19456', 'p=1', 't=2'], '19 MiB, 2 pasadas, 1 hilo')
  // Una cuenta con el formato de la primera versión del panel.
  const salt = randomBytes(16)
  const legacy = `scrypt$${salt.toString('hex')}$${scryptSync('vieja-contraseña-1', salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')}`
  await ctx.pool.query("INSERT INTO admin_users (username, password_hash) VALUES ('antiguo', $1)", [legacy])
  const b = browser(ctx.base, { ip: '198.51.100.10' })
  assert.equal((await b.login('otra-cosa-1234', 'antiguo')).status, 401)
  assert.equal(await hashOf('antiguo'), legacy, 'un fallo no toca el hash')
  assert.equal((await b.login('vieja-contraseña-1', 'antiguo')).status, 200)
  assert.match(await hashOf('antiguo'), /^\$argon2id\$/, 'al entrar bien, pasa a argon2id')
  assert.equal((await browser(ctx.base, { ip: '198.51.100.11' }).login('vieja-contraseña-1', 'antiguo')).status, 200)
  await ctx.pool.query("DELETE FROM admin_users WHERE username = 'antiguo'")
})

test('cookie HttpOnly y SameSite=Strict; en HTTPS, Secure y con prefijo __Host-', { skip }, async () => {
  const plain = await browser(ctx.base).login()
  assert.equal(plain.status, 200)
  assert.match(plain.setCookie[0], /^malkevnia_capitan=[\w-]{43}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=2592000$/)

  const https = browser(ctx.base, { headers: { 'X-Forwarded-Proto': 'https' } })
  const r = await https.login()
  assert.match(r.setCookie[0], /^__Host-malkevnia_capitan=[\w-]{43}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=2592000; Secure$/)
  assert.equal((await https.get('/auth')).data.captain.username, 'capitan')
  // Una cookie sin prefijo en HTTPS podría venir de un subdominio: no vale.
  const token = https.jar.cookie.split('=')[1]
  const tossed = await browser(ctx.base, { headers: { 'X-Forwarded-Proto': 'https', Cookie: `malkevnia_capitan=${token}` } }).get('/auth')
  assert.equal(tossed.data.captain, null)
  const out = await https.post('/auth/logout')
  assert.match(out.setCookie[0], /^__Host-malkevnia_capitan=; .*Max-Age=0; Secure$/)
  assert.equal((await https.get('/auth')).data.captain, null)
})

test('sin el token CSRF de la sesión no se puede cambiar nada', { skip }, async () => {
  const b = browser(ctx.base)
  const login = await b.login()
  assert.ok(login.data.csrf, 'el login devuelve el token')
  assert.equal((await b.get('/auth')).data.csrf, login.data.csrf, 'y GET /auth también')
  assert.equal((await b.get('/admin/tags')).status, 200, 'leer no lo necesita')
  assert.equal((await b.post('/admin/tags', { name: 'sin token' }, { 'X-CSRF-Token': '' })).status, 403)
  assert.equal((await b.post('/admin/tags', { name: 'token falso' }, { 'X-CSRF-Token': 'x'.repeat(43) })).status, 403)
  const other = browser(ctx.base)
  await other.login()
  assert.notEqual(other.jar.csrf, b.jar.csrf, 'cada sesión tiene el suyo')
  assert.equal((await b.post('/admin/tags', { name: 'token ajeno' }, { 'X-CSRF-Token': other.jar.csrf })).status, 403)
  assert.equal((await b.post('/admin/tags', { name: 'con token' })).status, 201)
  assert.equal((await b.post('/auth/password', { current: PASSWORD, password: 'x' }, { 'X-CSRF-Token': '' })).status, 403)
})

test('Fetch Metadata: lo que llega de otra web o de un subdominio se rechaza', { skip }, async () => {
  const b = browser(ctx.base)
  assert.equal((await b.login(PASSWORD, 'capitan', { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await b.login(PASSWORD, 'capitan', { 'Sec-Fetch-Site': 'same-site' })).status, 403)
  assert.equal((await b.login(PASSWORD, 'capitan', { 'Sec-Fetch-Site': 'same-origin' })).status, 200)
})

test('límite por IP: 8 contraseñas malas bloquean esa IP (y su /64 en IPv6), no las demás', { skip }, async () => {
  const bad = (ip) => browser(ctx.base, { ip }).login('no-es-esta-contraseña')
  for (let i = 0; i < 8; i++) assert.equal((await bad('203.0.113.20')).status, 401)
  assert.equal((await browser(ctx.base, { ip: '203.0.113.20' }).login()).status, 429, 'bloqueada aunque ahora acierte')
  assert.equal((await browser(ctx.base, { ip: '203.0.113.21' }).login()).status, 200, 'otra IP entra')

  for (let i = 1; i <= 8; i++) assert.equal((await bad(`2001:db8:5:6::${i}`)).status, 401)
  assert.equal((await browser(ctx.base, { ip: '2001:db8:5:6:aaaa::1' }).login()).status, 429, 'mismo /64, misma cuenta atrás')
  assert.equal((await browser(ctx.base, { ip: '2001:db8:5:7::1' }).login()).status, 200)
})

test('límite por cuenta: 50 fallos en una hora desde IPs distintas bloquean esa cuenta', { skip }, async () => {
  const { upsertCaptain } = await import('../server/auth.js')
  await upsertCaptain('vigia', 'otra-contraseña-larga')
  for (let i = 0; i < 50; i++) {
    const r = await browser(ctx.base, { ip: `198.51.100.${100 + i}` }).login('mal', 'vigia')
    assert.equal(r.status, 401)
  }
  assert.equal((await browser(ctx.base, { ip: '198.51.100.200' }).login('otra-contraseña-larga', 'vigia')).status, 429)
  assert.equal((await browser(ctx.base, { ip: '198.51.100.201' }).login()).status, 200, 'las demás cuentas, como siempre')
  const events = (await ctx.pool.query("SELECT outcome FROM admin_login_events WHERE username = 'vigia'")).rows.map((r) => r.outcome)
  assert.equal(events.filter((o) => o === 'blocked').length, 1, 'el bloqueo se apunta una vez')
  assert.equal(events.length, 50, 'los intentos ya bloqueados no llenan el registro')
})

test('verificación en dos pasos: activar, entrar, no repetir códigos, recuperación y desactivar', { skip }, async () => {
  const ip = '192.0.2.50'
  const b = browser(ctx.base, { ip })
  await b.login()
  const before = browser(ctx.base, { ip })
  await before.login()

  assert.equal((await b.post('/auth/totp/setup', { password: 'mala' })).status, 400, 'pide la contraseña')
  const setup = await b.post('/auth/totp/setup', { password: PASSWORD })
  assert.equal(setup.status, 200)
  const { secret, uri } = setup.data
  assert.match(secret, /^[A-Z2-7]{32}$/)
  assert.equal(uri, `otpauth://totp/Malkevnia:capitan?secret=${secret}&issuer=Malkevnia&algorithm=SHA1&digits=6&period=30`)
  const code = (step) => hotp(fromBase32(secret), step)
  const now = () => Math.floor(Date.now() / 30000)

  assert.equal((await b.post('/auth/totp/enable', { code: '000000' === code(now()) ? '111111' : '000000' })).status, 400)
  const enabled = await b.post('/auth/totp/enable', { code: code(now()) })
  assert.equal(enabled.status, 200)
  assert.equal(enabled.data.recovery_codes.length, 10)
  assert.deepEqual(enabled.data.captain, { username: 'capitan', totp: true, recovery_left: 10 })
  assert.equal((await before.get('/auth')).data.captain, null, 'las sesiones de antes, solo con contraseña, se cierran')
  assert.equal((await b.get('/auth')).data.captain.totp, true, 'la sesión que lo activa sigue')

  // Entrar ahora es en dos pasos: con la contraseña aún no hay sesión.
  const c = browser(ctx.base, { ip })
  const first = await c.login()
  assert.equal(first.status, 200)
  assert.equal(first.data.totp_required, true)
  assert.equal(first.data.captain, null)
  assert.equal(first.setCookie.length, 0, 'sin cookie hasta el segundo paso')
  const { challenge } = first.data
  const [uid, exp, nonce, mac] = challenge.split('.')
  assert.equal((await c.post('/auth/login/totp', { challenge: `${Number(uid) + 1}.${exp}.${nonce}.${mac}`, code: code(now()) })).status, 401, 'reto manipulado')
  assert.equal((await c.post('/auth/login/totp', { challenge: 'x', code: code(now()) })).status, 401)

  const last = Number((await ctx.pool.query("SELECT totp_last_step FROM admin_users WHERE username = 'capitan'")).rows[0].totp_last_step)
  assert.equal((await c.post('/auth/login/totp', { challenge, code: code(last) })).status, 401, 'el código del alta ya está gastado')
  const ok = await c.post('/auth/login/totp', { challenge, code: code(last + 1) })
  assert.equal(ok.status, 200)
  assert.equal(ok.data.captain.username, 'capitan')
  assert.equal((await c.get('/auth')).data.captain.totp, true)
  const again = browser(ctx.base, { ip })
  const second = await again.login()
  assert.equal((await again.post('/auth/login/totp', { challenge: second.data.challenge, code: code(last + 1) })).status, 401, 'un código, una vez')

  // Sin el móvil: un código de recuperación (da igual mayúsculas, espacios o guiones), y solo una vez.
  const recovery = enabled.data.recovery_codes[0]
  const r = await again.post('/auth/login/totp', { challenge: second.data.challenge, code: ` ${recovery.toUpperCase().replaceAll('-', ' ')} ` })
  assert.equal(r.status, 200)
  assert.equal(r.data.captain.recovery_left, 9)
  const third = browser(ctx.base, { ip })
  const t = await third.login()
  assert.equal((await third.post('/auth/login/totp', { challenge: t.data.challenge, code: recovery })).status, 401)

  // Códigos nuevos: los de antes dejan de valer.
  const fresh = await b.post('/auth/totp/recovery', { password: PASSWORD })
  assert.equal(fresh.data.recovery_codes.length, 10)
  assert.equal((await third.post('/auth/login/totp', { challenge: t.data.challenge, code: enabled.data.recovery_codes[1] })).status, 401)
  assert.equal((await b.post('/auth/totp/setup', { password: PASSWORD })).status, 400, 'ya está activada')

  // En el registro, un acceso completo es una sola línea; «contraseña bien, sin código» solo queda si no se pasó de ahí.
  const { events } = (await b.get('/auth/events')).data
  const outcomes = events.filter((e) => e.sender === events[0].sender).map((e) => e.outcome)
  for (const o of ['bad_code', 'ok', 'ok_recovery']) assert.ok(outcomes.includes(o), `registro: ${o}`)
  assert.equal(outcomes.filter((o) => o === 'password_ok').length, 1, 'solo el tercer navegador se quedó a medias')

  // Desactivar pide contraseña y un código.
  assert.equal((await b.post('/auth/totp/disable', { password: PASSWORD, code: '123' })).status, 400)
  const off = await b.post('/auth/totp/disable', { password: PASSWORD, code: fresh.data.recovery_codes[0] })
  assert.equal(off.status, 200)
  assert.equal(off.data.captain.totp, false)
  const plainLogin = await browser(ctx.base, { ip }).login()
  assert.equal(plainLogin.data.captain.username, 'capitan', 'otra vez solo con contraseña')
})

test('demasiados códigos malos bloquean el segundo paso de esa cuenta', { skip }, async () => {
  const { upsertCaptain } = await import('../server/auth.js')
  const pass = 'timonel-de-guardia-2026'
  await upsertCaptain('timonel', pass)
  const b = browser(ctx.base, { ip: '192.0.2.60' })
  await b.login(pass, 'timonel')
  const { secret } = (await b.post('/auth/totp/setup', { password: pass })).data
  const now = Math.floor(Date.now() / 30000)
  assert.equal((await b.post('/auth/totp/enable', { code: hotp(fromBase32(secret), now) })).status, 200)
  const wrong = hotp(fromBase32(secret), now - 5)
  for (let i = 0; i < 10; i++) {
    const x = browser(ctx.base, { ip: `192.0.2.${70 + i}` })
    const { challenge } = (await x.login(pass, 'timonel')).data
    assert.equal((await x.post('/auth/login/totp', { challenge, code: wrong })).status, 401)
  }
  const y = browser(ctx.base, { ip: '192.0.2.99' })
  const { challenge } = (await y.login(pass, 'timonel')).data
  assert.equal((await y.post('/auth/login/totp', { challenge, code: hotp(fromBase32(secret), now + 1) })).status, 429, 'la cuenta espera aunque llegue el bueno')
})

test('sesiones abiertas: listar, cerrar una y cerrar las demás', { skip }, async () => {
  const ip = '192.0.2.120'
  const a = browser(ctx.base, { ip, headers: { 'User-Agent': 'Firefox de prueba' } })
  const b = browser(ctx.base, { ip, headers: { 'User-Agent': 'Móvil de prueba' } })
  const c = browser(ctx.base, { ip })
  await a.login(); await b.login(); await c.login()
  const { sessions } = (await a.get('/auth/sessions')).data
  assert.ok(sessions.length >= 3)
  const mine = sessions.filter((s) => s.current)
  assert.equal(mine.length, 1)
  assert.equal(mine[0].user_agent, 'Firefox de prueba')
  assert.equal(sessions[0].token_hash, undefined, 'el hash entero no sale')
  const phone = sessions.find((s) => s.user_agent === 'Móvil de prueba')
  assert.equal((await a.del(`/auth/sessions/${phone.id}`)).status, 204)
  assert.equal((await b.get('/auth')).data.captain, null)
  assert.ok((await a.post('/auth/sessions/close-others')).data.closed >= 1)
  assert.equal((await c.get('/auth')).data.captain, null)
  assert.equal((await a.get('/auth')).data.captain.username, 'capitan')
  const own = (await a.get('/auth/sessions')).data.sessions
  assert.equal(own.length, 1)
  const bye = await a.del(`/auth/sessions/${own[0].id}`)
  assert.match(bye.setCookie[0], /Max-Age=0/, 'cerrar la propia borra la cookie')
  assert.equal((await a.get('/auth')).data.captain, null)
})

test('registro de accesos en el panel', { skip }, async () => {
  const b = browser(ctx.base, { ip: '192.0.2.130' })
  await b.login('equivocada-1234')
  await b.login()
  const { events } = (await b.get('/auth/events')).data
  assert.equal(events[0].outcome, 'ok')
  assert.equal(events[1].outcome, 'bad_password')
  assert.equal(events[0].sender, events[1].sender, 'la misma huella de IP')
  assert.equal(events[0].ip_hash, undefined)
  assert.equal((await browser(ctx.base).get('/auth/events')).status, 401)
})

test('cambiar la contraseña: pide la actual, rechaza las flojas y cierra las demás sesiones', { skip }, async () => {
  const ip = '192.0.2.140'
  const a = browser(ctx.base, { ip })
  const other = browser(ctx.base, { ip })
  await a.login(); await other.login()
  assert.equal((await a.post('/auth/password', { current: 'no-es', password: 'una frase larga del capitán' })).status, 400)
  for (const weak of ['corta', 'aaaaaaaaaaaa', 'capitan1234', 'Malkevnia2026']) {
    assert.equal((await a.post('/auth/password', { current: PASSWORD, password: weak })).status, 400, weak)
  }
  assert.equal((await a.post('/auth/password', { current: PASSWORD, password: 'el capitán navega tranquilo' })).status, 200)
  assert.equal((await other.get('/auth')).data.captain, null)
  assert.equal((await a.get('/auth')).data.captain.username, 'capitan')
  assert.equal((await browser(ctx.base, { ip }).login('el capitán navega tranquilo')).status, 200)
  await a.post('/auth/password', { current: 'el capitán navega tranquilo', password: PASSWORD })
})

test('una sesión caduca a los 7 días sin usarse', { skip }, async () => {
  const b = browser(ctx.base, { ip: '192.0.2.150' })
  await b.login()
  await ctx.pool.query("UPDATE admin_sessions SET last_seen_at = now() - interval '8 days'")
  assert.equal((await b.get('/auth')).data.captain, null)
  assert.equal((await b.get('/admin/stats')).status, 401)
})

const tally = (responses) => responses.reduce((n, r) => ({ ...n, [r.status]: (n[r.status] || 0) + 1 }), {})

test('una ráfaga a la vez no se salta los límites', { skip }, async () => {
  const wrong = await Promise.all(Array.from({ length: 30 }, () => browser(ctx.base, { ip: '198.18.0.1' }).login('no-es-esta-contraseña')))
  assert.deepEqual(tally(wrong), { 401: 8, 429: 22 }, 'contraseñas: solo se comprueban 8')

  // Alguien que ya tiene la contraseña prueba códigos desde muchas IPs a la vez.
  const { upsertCaptain } = await import('../server/auth.js')
  const pass = 'grumete-de-guardia-2026'
  await upsertCaptain('grumete', pass)
  const own = browser(ctx.base, { ip: '198.18.0.2' })
  await own.login(pass, 'grumete')
  const { secret } = (await own.post('/auth/totp/setup', { password: pass })).data
  const now = Math.floor(Date.now() / 30000)
  assert.equal((await own.post('/auth/totp/enable', { code: hotp(fromBase32(secret), now) })).status, 200)
  const good = new Set(Array.from({ length: 6 }, (_, i) => hotp(fromBase32(secret), now - 2 + i)))
  const bad = Array.from({ length: 200 }, (_, i) => String(100000 + i)).filter((c) => !good.has(c))
  const { challenge } = (await browser(ctx.base, { ip: '198.18.0.3' }).login(pass, 'grumete')).data
  const codes = await Promise.all(bad.map((code, i) => browser(ctx.base, { ip: `198.18.1.${i}` }).post('/auth/login/totp', { challenge, code })))
  assert.deepEqual(tally(codes), { 401: 10, 429: bad.length - 10 }, 'códigos: solo se comprueban 10')
})

test('los fallos de otros no dejan fuera al capitán donde ya ha entrado', { skip }, async () => {
  const { upsertCaptain } = await import('../server/auth.js')
  const pass = 'piloto-de-guardia-2026'
  await upsertCaptain('piloto', pass)
  const home = '198.18.2.1'
  assert.equal((await browser(ctx.base, { ip: home }).login(pass, 'piloto')).status, 200)
  for (let batch = 0; batch < 2; batch++) {
    await Promise.all(Array.from({ length: 25 }, (_, i) => browser(ctx.base, { ip: `198.18.3.${batch * 25 + i}` }).login('mal', 'piloto')))
  }
  assert.equal((await browser(ctx.base, { ip: '198.18.4.1' }).login(pass, 'piloto')).status, 429, 'desde un sitio nuevo toca esperar')
  assert.equal((await browser(ctx.base, { ip: home }).login(pass, 'piloto')).status, 200, 'desde casa se entra')
  for (let i = 0; i < 8; i++) await browser(ctx.base, { ip: home }).login('mal', 'piloto')
  assert.equal((await browser(ctx.base, { ip: home }).login(pass, 'piloto')).status, 429, 'pero el límite de esa IP sigue')
})

test('las tildes valen igual se escriban como se escriban (NFC o NFD)', { skip }, async () => {
  const { upsertCaptain } = await import('../server/auth.js')
  await upsertCaptain('acentos', 'próxima estación: Andrómeda'.normalize('NFC'))
  assert.equal((await browser(ctx.base, { ip: '198.18.5.1' }).login('próxima estación: Andrómeda'.normalize('NFD'), 'acentos')).status, 200)
})

test('peticiones raras: sin cuerpo, rotas, con bytes nulos o enormes', { skip }, async () => {
  const raw = (body, headers = { 'Content-Type': 'application/json' }) =>
    fetch(`${ctx.base}/auth/login`, { method: 'POST', headers: { 'X-Forwarded-For': '198.18.6.1', ...headers }, body })
  assert.equal((await raw(undefined, {})).status, 401, 'sin cuerpo es una contraseña vacía')
  const broken = await raw('{"username":')
  assert.equal(broken.status, 400)
  assert.match((await broken.json()).error, /JSON/)
  assert.equal((await raw(JSON.stringify({ username: 'a\u0000b', password: 'x' }))).status, 400)
  const huge = await raw(JSON.stringify({ username: 'a'.repeat(200_000), password: 'x' }))
  assert.equal(huge.status, 413, 'sin sesión no se leen cuerpos grandes')
  assert.match((await huge.json()).error, /grande/)
})

test('npm run capitan sin terminal: cambia la contraseña, cierra las sesiones y quita la verificación en dos pasos', { skip }, async () => {
  const run = (args, env = {}) => new Promise((resolve) => {
    const child = execFile(process.execPath, ['scripts/capitan.js', ...args],
      { cwd: new URL('..', import.meta.url), env: { ...process.env, DATABASE_URL: DB_URL, ...env } },
      (err, stdout, stderr) => resolve({ code: err?.code ?? 0, out: stdout + stderr }))
    child.stdin.end()
  })
  const pass = 'contramaestre-de-guardia-2026'
  assert.match((await run(['contramaestre'], { ADMIN_PASSWORD: pass })).out, /ya puedes entrar en \/admin como «contramaestre»/)
  const b = browser(ctx.base, { ip: '198.18.7.1' })
  assert.equal((await b.login(pass, 'contramaestre')).status, 200)
  const { secret } = (await b.post('/auth/totp/setup', { password: pass })).data
  assert.equal((await b.post('/auth/totp/enable', { code: hotp(fromBase32(secret), Math.floor(Date.now() / 30000)) })).status, 200)

  assert.equal((await run(['contramaestre', '--sin-2fa'])).code, 0)
  assert.equal((await b.get('/auth')).data.captain, null, 'las sesiones se cierran')
  const again = browser(ctx.base, { ip: '198.18.7.1' })
  assert.equal((await again.login(pass, 'contramaestre')).data.captain.totp, false, 'y se entra solo con la contraseña')
  assert.match((await run(['contramaestre', '--cerrar-sesiones'])).out, /^1 sesión/m)
  assert.equal((await again.get('/auth')).data.captain, null)
  const weak = await run(['contramaestre'], { ADMIN_PASSWORD: 'corta' })
  assert.equal(weak.code, 1)
  assert.match(weak.out, /al menos 10 caracteres/)
  assert.equal((await run(['nadie', '--sin-2fa'])).code, 1)
})
