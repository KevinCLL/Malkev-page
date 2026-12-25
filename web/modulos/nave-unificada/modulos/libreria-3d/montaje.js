//# allFunctionsCalledOnLoad
// montaje.js · La biblioteca dentro de La Malkevnia unificada (extensión, ver CONTRATO.md).
// La nave ya crea y coloca la librería (integracion.js) y la deja en M.modules.libreria. Aquí se le añade lo que
// pide una nave en primera persona:
//   - el libro que apuntas con la mirilla asoma de la balda y el aviso de «usar» dice su título;
//   - con el libro en la mano: arrastrar lo gira, tocarlo o F le da la vuelta, ← → pasan al de al lado,
//     y E, Esc o un clic fuera lo devuelven a su sitio.
// No crea nada propio: si se quita, la librería sigue funcionando como la montó la nave.

const LARGO = 46, LARGO_MOVIL = 26;
const SIN_LIBRO = 'Apunta a un libro para sacarlo';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default async function montar(M) {
  const lib = M.modules?.libreria;
  if (typeof lib?.apuntar !== 'function') throw new Error('la nave no ha montado la librería 3D v2');
  const sala = M.rooms.biblioteca, jugador = M.player;
  const largo = matchMedia('(hover: none)').matches ? LARGO_MOVIL : LARGO;
  lib.init({ camera: M.camera, renderer: M.renderer, eventos: 'mano' });

  // el punto de uso que puso la nave junto a la estantería
  const punto = M.interact?.find(i => /libro de la mirilla/i.test(typeof i.label === 'string' ? i.label : '')) || null;
  const rotulo = punto?.label;
  if (punto) punto.label = SIN_LIBRO;

  // en pantallas pequeñas, los rótulos de la nave dejan sitio al libro que tienes en la mano
  const estilo = document.createElement('style');
  estilo.textContent = '@media (max-width:640px){body:has(.lib3d-ficha:not([hidden])) :is(#room,#sound,#mini,#help){opacity:0!important;pointer-events:none!important}}';
  document.head.appendChild(estilo);

  let cuadro = 0, visto = null;
  const soltarCuadro = M.onFrame(() => {
    if (cuadro++ % 2) return; // a 30 veces por segundo sobra
    const dentro = jugador.x > sala.x0 && jugador.x < sala.x1 && jugador.z > sala.z0 && jugador.z < sala.z1;
    const libro = lib.apuntar(dentro && !jugador.seated ? M.centerRay?.() : null);
    if (libro === visto) return;
    visto = libro;
    if (punto) punto.label = libro ? `Sacar «${esc(libro.titulo.length > largo ? libro.titulo.slice(0, largo - 1).trimEnd() + '…' : libro.titulo)}»` : SIN_LIBRO;
  });

  // E, la tecla de usar, también lo devuelve (la nave pasa antes por aquí: el mismo golpe de tecla no lo vuelve a sacar)
  const tecla = e => {
    if (e.code !== 'KeyE' || !lib.abierto) return false;
    if (!e.repeat) lib.cerrar();
    return true;
  };
  M.captures?.push(tecla);

  return {
    lib,
    dispose() {
      soltarCuadro?.(); estilo.remove();
      const i = M.captures?.indexOf(tecla) ?? -1; if (i >= 0) M.captures.splice(i, 1);
      lib.apuntar(null); lib.init({ eventos: false });
      if (punto) punto.label = rotulo;
    },
  };
}
