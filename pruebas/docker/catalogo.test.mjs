// Paso 3b de web/DESPLIEGUE.md: la web con el catálogo, que es como irá en producción.
import assert from 'node:assert/strict';
import { clave, conPila, pedir, pila, rutasDeLaWeb, soloPuertosLocales } from './pila.mjs';

const WEB = 'http://127.0.0.1:4391';
const CATALOGO = 'http://127.0.0.1:4392';
const ADMIN_PASSWORD = clave();
const p = pila(
  'catalogo',
  ['web/docker-compose.yml', 'web/docker-compose.catalogo.yml', 'pruebas/docker/web.yml', 'pruebas/docker/catalogo.yml'],
  { WEB_PORT: '4391', CATALOGO_PORT: '4392', POSTGRES_PASSWORD: clave(), ADMIN_PASSWORD },
);

conPila('La web con el catálogo (paso 3b de la guía)', p, (prueba) => {
  prueba('el seed del catálogo carga las entradas del blog', async () => {
    await p.compose('exec', '-T', 'catalogo', 'npm', 'run', 'seed');
    const { total } = await (await pedir(`${CATALOGO}/api/v1/posts?limit=1`)).json();
    assert.ok(total > 0, 'la API no tiene ninguna entrada: el seed se ha saltado los posts');
  });
  prueba('la web lee del catálogo', async () => {
    const salud = await (await pedir(`${WEB}/api/salud`)).json();
    assert.equal(salud.estado, 'ok');
    assert.equal(salud.catalogo, 'ok');
  });
  prueba('la nave lleva la colección de la consola, no la de su build', async () => {
    for (const datos of ['datos/filmoteca.js', 'modulos/libreria-3d/libreria-datos.js', 'modulos/kallax-3d/kallax-data.js', 'modulos/ordenador-abordo/datos-base.js']) {
      assert.match(await (await pedir(`${WEB}/modulos/nave-unificada/${datos}`)).text(), /^\/\/ Lo contesta la web/, datos);
    }
  });
  rutasDeLaWeb(prueba, WEB);
  prueba('el panel del capitán responde y su API pide la clave', async () => {
    assert.equal((await pedir(`${CATALOGO}/admin/`)).status, 200);
    assert.equal((await pedir(`${CATALOGO}/api/v1/admin/posts`)).status, 401);
  });
  prueba('el capitán entra con la clave del .env', async () => {
    const entrar = (password) => pedir(`${CATALOGO}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'capitan', password }),
    });
    assert.equal((await entrar('otra-clave')).status, 401);
    assert.equal((await entrar(ADMIN_PASSWORD)).status, 200);
  });
  soloPuertosLocales(prueba, p);
});
