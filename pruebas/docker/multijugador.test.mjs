// El servidor del multijugador con su docker-compose: solo lectura, sin privilegios y con 128 MB.
import assert from 'node:assert/strict';
import { conPila, pedir, pila, soloPuertosLocales } from './pila.mjs';

const p = pila('multijugador', ['packages/multijugador/docker-compose.yml', 'pruebas/docker/multijugador.yml']);

conPila('El servidor del multijugador', p, (prueba) => {
  prueba('/health responde', async () => {
    assert.equal((await pedir('http://127.0.0.1:4393/health')).status, 200);
  });
  soloPuertosLocales(prueba, p);
});
