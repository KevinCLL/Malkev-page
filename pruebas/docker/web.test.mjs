// Paso 3 de web/DESPLIEGUE.md: la web con su propio PostgreSQL.
import assert from 'node:assert/strict';
import { clave, conPila, entradasDelFeed, pedir, pila, rutasDeLaWeb, soloPuertosLocales } from './pila.mjs';

const WEB = 'http://127.0.0.1:4390';
const p = pila('web', ['web/docker-compose.yml', 'pruebas/docker/web.yml'], { WEB_PORT: '4390', POSTGRES_PASSWORD: clave() });

conPila('La web con su PostgreSQL (paso 3 de la guía)', p, (prueba) => {
  prueba('el seed carga la bitácora', async () => {
    await p.compose('exec', '-T', 'web', 'node', 'scripts/seed.mjs');
    assert.ok(await entradasDelFeed(WEB) > 0, 'el feed no tiene entradas');
  });
  prueba('la web lee de la base de datos', async () => {
    const salud = await (await pedir(`${WEB}/api/salud`)).json();
    assert.equal(salud.estado, 'ok');
    assert.equal(salud.baseDeDatos, 'ok');
  });
  rutasDeLaWeb(prueba, WEB);
  soloPuertosLocales(prueba, p);
  prueba('vuelve a arrancar sobre la misma base de datos, con la bitácora en su sitio', async () => {
    const antes = await entradasDelFeed(WEB);
    await p.parar();
    await p.levantar();
    assert.equal(await entradasDelFeed(WEB), antes);
    assert.equal((await pedir(`${WEB}/bitacora/proyecto-arca-trasfondo`)).status, 200);
  });
});
