import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { CAPITAN } from './entorno';

/*
 * Ayudas para las pruebas que hacen de capitán: su sesión, lo que crea y dejarlo todo como estaba.
 */

/** Un título que no tenga nadie más: las pruebas van a la vez sobre la misma base de datos. */
export const unico = (texto: string) => `${texto} ${Math.random().toString(36).slice(2, 8)}`;

/** Un enlace del menú de la consola. En un móvil está plegado y hay que abrirlo antes. */
export async function enElMenu(page: Page, nombre: string): Promise<Locator> {
  const enlace = page.getByRole('complementary').getByRole('link', { name: nombre, exact: true });
  const abrir = page.getByRole('button', { name: 'Menú' });
  await expect(enlace.or(abrir)).toBeVisible();
  if (await abrir.isVisible()) await abrir.click();
  return enlace;
}

/** Un PNG de verdad de un color, hecho en el navegador. */
export async function foto(page: Page, color: string): Promise<Buffer> {
  const base64 = await page.evaluate((c) => {
    const lienzo = document.createElement('canvas');
    lienzo.width = 32;
    lienzo.height = 24;
    const ctx = lienzo.getContext('2d')!;
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 32, 24);
    return lienzo.toDataURL('image/png').split(',')[1];
  }, color);
  return Buffer.from(base64, 'base64');
}

/** La API del panel con la misma sesión que el navegador. Apunta lo que crea y lo que cambia, y lo deshace al final. */
export function cliente(request: APIRequestContext) {
  const base = '/api/v1';
  let csrf = '';
  const titulos = new Set<string>();
  const porDeshacer: (() => Promise<unknown>)[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- respuestas JSON de la API, sin tipos propios
  async function pedir(method: string, ruta: string, data?: unknown): Promise<any> {
    const res = await request.fetch(base + ruta, { method, data, headers: { 'X-CSRF-Token': csrf } });
    expect(res.ok(), `${method} ${ruta}: HTTP ${res.status()}`).toBe(true);
    return res.status() === 204 ? null : res.json();
  }
  /** Sin quejarse: puede que lo haya borrado ya la prueba. */
  const borrar = (ruta: string) => request.fetch(base + ruta, { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } });
  const entradas = async (titulo: string) => {
    const { posts } = await pedir('GET', `/admin/posts?limit=100&q=${encodeURIComponent(titulo)}`);
    return posts.filter((p: { title: string }) => p.title === titulo);
  };
  return {
    pedir,
    entradas,
    /** Título propio para una entrada que se va a escribir en el navegador: al acabar se borra. */
    titulo(texto: string) {
      const t = unico(texto);
      titulos.add(t);
      return t;
    },
    async entrar() {
      const res = await request.post(`${base}/auth/login`, { data: { username: CAPITAN.usuario, password: CAPITAN.clave } });
      expect(res.ok(), 'el capitán no puede entrar').toBe(true);
      ({ csrf } = await res.json());
    },
    async crear(ruta: string, data: unknown) {
      const nuevo = await pedir('POST', ruta, data);
      porDeshacer.push(() => borrar(`${ruta}/${nuevo.id}`));
      return nuevo;
    },
    /** Cambia algo que ya estaba en el catálogo. */
    async cambiar(id: number, datos: Record<string, unknown>) {
      const antes = await pedir('GET', `/admin/items/${id}`);
      await pedir('PATCH', `/admin/items/${id}`, datos);
      porDeshacer.push(() => pedir('PATCH', `/admin/items/${id}`, Object.fromEntries(Object.keys(datos).map((k) => [k, antes[k]]))));
    },
    /** Saca algo de su sitio en una colección. */
    async sacar(coleccion: number, id: number) {
      const { items } = await pedir('GET', `/admin/collections/${coleccion}`);
      const { slot } = items.find((x: { id: number }) => x.id === id);
      await pedir('DELETE', `/admin/collections/${coleccion}/items/${id}`);
      porDeshacer.push(() => pedir('POST', `/admin/collections/${coleccion}/items`, { item_id: id, ...slot }));
    },
    async subir(buffer: Buffer): Promise<string> {
      const res = await request.post(`${base}/admin/media?name=portada.png`, { data: buffer, headers: { 'Content-Type': 'image/png', 'X-CSRF-Token': csrf } });
      expect(res.ok()).toBe(true);
      return (await res.json()).url;
    },
    async recoger() {
      for (const t of titulos) for (const p of await entradas(t)) await borrar(`/admin/posts/${p.id}`);
      titulos.clear();
      while (porDeshacer.length) await porDeshacer.pop()!();
    },
  };
}
