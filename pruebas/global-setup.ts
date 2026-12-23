/**
 * Antes de las pruebas (ya con los servidores arrancados): deja la entrada testigo en la fuente
 * de la que lee la web. Es idempotente, así que se puede repetir contra los mismos servidores.
 */
import pg from 'pg';
import { CAPITAN, CATALOGO, DATABASE_URL, ENTRADA_TESTIGO, FUENTE } from './lib/entorno';

async function testigoEnPostgres() {
  const cliente = new pg.Client({ connectionString: DATABASE_URL });
  await cliente.connect();
  try {
    await cliente.query(
      `insert into entradas (slug, titulo, descripcion, html, etiquetas, publicado_en)
       values ($1, $2, $3, $4, $5, now() - interval '1 minute')
       on conflict (slug) do update set titulo = excluded.titulo, descripcion = excluded.descripcion,
         html = excluded.html, etiquetas = excluded.etiquetas, publicado_en = excluded.publicado_en`,
      [ENTRADA_TESTIGO.slug, ENTRADA_TESTIGO.titulo, ENTRADA_TESTIGO.descripcion, ENTRADA_TESTIGO.html, ['pruebas']],
    );
  } finally {
    await cliente.end();
  }
}

/** Como lo haría el capitán desde la consola: entra con su cuenta y publica por la API de administración. */
async function testigoEnCatalogo() {
  const api = `${CATALOGO}/api/v1`;
  const ya = await fetch(`${api}/posts/${ENTRADA_TESTIGO.slug}`);
  if (ya.ok) return;

  const login = await fetch(`${api}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: CAPITAN.usuario, password: CAPITAN.clave }),
  });
  if (!login.ok) throw new Error(`El catálogo no deja entrar al capitán: HTTP ${login.status} ${await login.text()}`);
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
  const { csrf = '' } = (await login.json()) as { csrf?: string };

  const res = await fetch(`${api}/admin/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrf },
    body: JSON.stringify({
      slug: ENTRADA_TESTIGO.slug,
      title: ENTRADA_TESTIGO.titulo,
      description: ENTRADA_TESTIGO.descripcion,
      content_html: ENTRADA_TESTIGO.html,
      status: 'published',
      tags: ['pruebas'],
    }),
  });
  if (res.status !== 201) throw new Error(`No se pudo publicar la entrada testigo: HTTP ${res.status} ${await res.text()}`);
}

export default async function globalSetup() {
  if (FUENTE === 'postgres') await testigoEnPostgres();
  if (FUENTE === 'catalogo') await testigoEnCatalogo();
}
