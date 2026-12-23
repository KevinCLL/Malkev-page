// La cuenta del capitán desde la línea de comandos (sirve también como llave de emergencia).
//   npm run capitan                       crea la cuenta o cambia la contraseña (la pregunta sin mostrarla)
//   npm run capitan -- otro-usuario       lo mismo con otro nombre de usuario
//   ADMIN_PASSWORD=… npm run capitan < /dev/null    sin preguntar, para scripts
//   npm run capitan -- --sin-2fa          quita la verificación en dos pasos (móvil y códigos perdidos)
//   npm run capitan -- --cerrar-sesiones  cierra todas las sesiones abiertas del panel
// Cambiar la contraseña cierra también todas las sesiones.
import { createInterface } from 'node:readline'
import { pool, one, query } from '../server/db.js'
import { checkNewPassword, disableTotp, upsertCaptain } from '../server/auth.js'
import { migrate } from './migrate.js'

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const username = args.find((a) => !a.startsWith('--')) || process.env.ADMIN_USER || 'capitan'

function ask(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    rl._writeToOutput = (s) => rl.output.write(s.startsWith(question) ? s : '')
    rl.question(question, (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer) })
  })
}

async function findUser() {
  const user = await one('SELECT id, username FROM admin_users WHERE username = $1', [username])
  if (!user) throw new Error(`No existe la cuenta «${username}».`)
  return user
}

try {
  await migrate({ log: () => {} })
  if (flags.has('--sin-2fa')) {
    const user = await findUser()
    await disableTotp(user.id)
    await query('DELETE FROM admin_sessions WHERE user_id = $1', [user.id])
    console.log(`Verificación en dos pasos desactivada para «${user.username}» y sesiones cerradas. Actívala de nuevo en Ajustes.`)
  } else if (flags.has('--cerrar-sesiones')) {
    const user = await findUser()
    const r = await query('DELETE FROM admin_sessions WHERE user_id = $1', [user.id])
    console.log(r.rowCount === 1 ? '1 sesión cerrada.' : `${r.rowCount} sesiones cerradas.`)
  } else {
    // Con un terminal delante se pregunta siempre: dentro del contenedor ADMIN_PASSWORD está puesta (es la inicial
    // del .env) y usarla sin avisar devolvería la cuenta a una contraseña vieja.
    let password = process.env.ADMIN_PASSWORD
    if (process.stdin.isTTY || !password) {
      password = checkNewPassword(await ask(`Contraseña nueva para «${username}» (mínimo 10 caracteres, no se ve al escribir): `), username)
      if ((await ask('Repítela: ')) !== password) throw new Error('No coinciden. No se ha cambiado nada.')
    }
    const user = await upsertCaptain(username, password)
    console.log(`Listo: ya puedes entrar en /admin como «${user.username}».`)
  }
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
} finally {
  await pool.end()
}
