// Ayudas para las pruebas contra un PostgreSQL de verdad (TEST_DATABASE_URL, una base de datos que se vacía).
// Cada fichero de pruebas arranca su propio servidor; se ejecutan de uno en uno (--test-concurrency=1).
export const DB_URL = process.env.TEST_DATABASE_URL
export const skip = !DB_URL && 'Falta TEST_DATABASE_URL'
export const PASSWORD = 'contraseña-de-prueba'

export async function startCatalog() {
  process.env.DATABASE_URL = DB_URL
  process.env.COMMENT_MIN_AGE_MS = '0'
  const { pool } = await import('../server/db.js')
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public')
  const { migrate } = await import('../scripts/migrate.js')
  await migrate({ log: () => {} })
  const { upsertCaptain } = await import('../server/auth.js')
  await upsertCaptain('capitan', PASSWORD)
  const { createApp } = await import('../server/index.js')
  const app = await createApp()
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)) })
  const base = `http://127.0.0.1:${server.address().port}/api/v1`
  return { pool, base, close: async () => { server.close(); await pool.end() } }
}

// Un navegador de mentira: guarda su cookie y su token CSRF. `ip` simula la IP real que pondría el proxy
// (las peticiones salen de 127.0.0.1, que es un proxy de confianza, así que se respeta X-Forwarded-For).
export function browser(base, { ip, headers: always = {} } = {}) {
  const jar = { cookie: '', csrf: '' }
  async function call(method, path, body, headers = {}) {
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(jar.cookie ? { Cookie: jar.cookie } : {}),
        ...(jar.cookie && jar.csrf && !['GET', 'HEAD'].includes(method) ? { 'X-CSRF-Token': jar.csrf } : {}),
        ...(ip ? { 'X-Forwarded-For': ip } : {}),
        ...always,
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
    const setCookie = res.headers.getSetCookie()
    for (const line of setCookie) {
      const pair = line.split(';')[0]
      jar.cookie = /Max-Age=0/i.test(line) ? '' : pair
    }
    const data = res.status === 204 ? null : await res.json().catch(() => null)
    if (data?.csrf) jar.csrf = data.csrf
    return { status: res.status, data, setCookie }
  }
  return {
    jar,
    call,
    get: (path, headers) => call('GET', path, undefined, headers),
    post: (path, body = {}, headers) => call('POST', path, body, headers),
    put: (path, body = {}, headers) => call('PUT', path, body, headers),
    patch: (path, body = {}, headers) => call('PATCH', path, body, headers),
    del: (path, headers) => call('DELETE', path, undefined, headers),
    login: (password = PASSWORD, username = 'capitan', headers) => call('POST', '/auth/login', { username, password }, headers),
  }
}
