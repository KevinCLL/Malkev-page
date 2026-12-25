// ¿Se ha lanzado este fichero (node server/index.js) o lo importa otro? Comparando rutas y no el texto de la
// URL, que en Windows no se parece: file:///C:/… frente a C:\…
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const isMain = (url) => !!process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(url)
