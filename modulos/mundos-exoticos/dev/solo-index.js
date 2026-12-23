// Solo para el banco de pruebas: sustituye a tipos/index.js cargando únicamente los tipos pedidos,
// para que un archivo a medio escribir de otro tipo no rompa las pruebas de los demás.
const ids = (new URL(import.meta.url).searchParams.get('tipos') || '').split(',').filter(Boolean);
const mods = await Promise.all(ids.map(id => import(`../tipos/${id}.js?v=${Date.now()}`)));
export const TIPOS = mods.map(m => m.default);
