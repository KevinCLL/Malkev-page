// Servidor del catálogo: API REST en /api/v1, imágenes en /uploads y el panel del capitán en /admin
// (Vite en desarrollo con --dev, la build de dist/ en producción).
import express from 'express'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from './db.js'
import { apiRouter } from './routes.js'
import { securityHeaders, cors } from './guard.js'
import { pgMessage } from './lib/http.js'
import { dummyHash, hasCaptain, upsertCaptain } from './auth.js'
import { isMain } from './lib/main.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DEV = process.argv.includes('--dev')
const PORT = Number(process.env.PORT) || 4400
const UPLOADS_DIR = resolve(ROOT, process.env.UPLOADS_DIR || 'uploads')
mkdirSync(UPLOADS_DIR, { recursive: true })

// CSP del panel compilado: solo scripts propios; las imágenes pueden venir de fuera (portadas) y los
// vídeos incrustados en las entradas antiguas son iframes de YouTube/Vimeo.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  'img-src * data: blob:',
  "media-src 'self' https:",
  "connect-src 'self'",
  'frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://open.spotify.com',
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')
function adminCsp(req, res, next) {
  res.setHeader('Content-Security-Policy', CSP)
  next()
}

export async function createApp({ dev = false } = {}) {
  const app = express()
  app.disable('x-powered-by')
  // Detrás de Caddy/Nginx en el Hetzner: en Docker el proxy llega desde una red privada, no desde 127.0.0.1.
  // Sin esto, todas las visitas tendrían la IP del proxy y compartirían los límites de intentos.
  app.set('trust proxy', process.env.TRUST_PROXY || 'loopback, linklocal, uniquelocal')
  app.use(securityHeaders)

  const origins = String(process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
  app.use('/api/v1', cors(origins), apiRouter({ uploadsDir: UPLOADS_DIR }))
  app.use('/api', (req, res) => res.status(404).json({ error: 'Esa ruta de la API no existe.' }))

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d', immutable: true }))
  // Imágenes del blog de Jekyll (../../assets), para que los posts importados se vean igual.
  const legacyAssets = join(ROOT, '..', '..', 'assets')
  if (existsSync(legacyAssets)) app.use('/assets', express.static(legacyAssets, { maxAge: '1d' }))

  if (dev) {
    const { createServer } = await import('vite')
    const vite = await createServer({ configFile: join(ROOT, 'vite.config.js'), root: join(ROOT, 'admin'), server: { middlewareMode: true }, appType: 'spa' })
    app.use(vite.middlewares)
  } else {
    const dist = join(ROOT, 'dist')
    if (existsSync(dist)) {
      app.use('/admin', adminCsp, express.static(dist, { index: false, maxAge: '1h' }))
      app.get(/^\/admin(\/.*)?$/, adminCsp, (req, res) => {
        res.setHeader('Cache-Control', 'no-cache')
        res.sendFile(join(dist, 'index.html'))
      })
    }
  }
  app.get('/', (req, res) => res.redirect('/admin/'))

  // Errores: los nuestros llevan status; los de PostgreSQL y los del cuerpo de la petición se traducen; el resto es 500.
  const BODY_ERRORS = {
    'entity.too.large': 'Lo que has mandado es demasiado grande.',
    'entity.parse.failed': 'El cuerpo de la petición no es un JSON válido.',
  }
  app.use((err, req, res, next) => {
    const pg = pgMessage(err)
    const status = err.status || err.statusCode || (pg ? pg[0] : 500)
    if (status >= 500 && status !== 503) console.error(err)
    const message = pg?.[1] ?? BODY_ERRORS[err.type] ?? (status >= 500 && !err.status ? 'Algo ha fallado en el servidor.' : err.message)
    res.status(status).json({ error: message })
  })
  dummyHash().catch(() => {}) // que el primer intento con un usuario inventado no tarde más que los demás
  return app
}

if (isMain(import.meta.url)) {
  if (!(await hasCaptain()) && process.env.ADMIN_PASSWORD) {
    // Una contraseña que no vale (corta, igual al usuario…) no tumba el servidor: la web y la API siguen
    // y la cuenta se crea luego con `npm run capitan`.
    try {
      await upsertCaptain(process.env.ADMIN_USER || 'capitan', process.env.ADMIN_PASSWORD)
      console.log(`Cuenta del capitán creada (${process.env.ADMIN_USER || 'capitan'}).`)
    } catch (err) {
      console.error(`No se ha creado la cuenta del capitán con ADMIN_PASSWORD: ${err.message}`)
    }
  }
  const app = await createApp({ dev: DEV })
  // Sin HOST escucha en todas las direcciones, que es lo que necesita dentro de un contenedor.
  const server = app.listen(PORT, process.env.HOST || undefined, (err) => {
    if (err) throw err // p. ej. el puerto ya está ocupado
    console.log(`Catálogo de Malkevnia en http://localhost:${PORT}  (panel: /admin, API: /api/v1)`)
  })
  const stop = () => server.close(() => pool.end().then(() => process.exit(0)))
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
}
