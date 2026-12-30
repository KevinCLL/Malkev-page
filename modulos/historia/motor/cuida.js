// cuida.js · La resolución que aguanta cada aparato. Mide lo que tarda cada imagen y la ajusta para ir a sesenta por segundo sin saltos: cuanto más lejos está, más baja de golpe.
//   Sin three ni navegador, para probarlo con node: pruebas/cuida.mjs
export function crearCuida({ min = 0.55, alLento = () => {} } = {}) {
  // a 56 de media, en una pantalla de sesenta ya salta una imagen de cada catorce, y se nota al mirar alrededor
  const BIEN = 1 / 56, LENTO = 1 / 47, LEJOS = 1 / 30, META = 1 / 64, PRONTO = 5, CALMA = 1.2; let escala = 1, v = [], t = 0, malos = 0, buenos = 0, aguanta = PRONTO, subida = 0, antes = null, mudo = 0, tope = false, dicho = false, calma = CALMA, baja = null, vueltas = 0, subio = false, ritmo = 1;
  const olvida = () => { v.length = 0; t = 0; };
  /** Lo que tarda de media, sin que un parón suelto cuente por más de tres imágenes. Y si van todas iguales: entonces no salta ninguna, es el ritmo de la pantalla. */
  const mide = () => { v.sort((a, b) => a - b); const n = v.length, k = v[n >> 1] * 3; let s = 0; for (const x of v) s += Math.min(x, k); return [s / n, v[Math.floor(n * 0.94)] - v[Math.floor(n * 0.06)] < v[n >> 1] * 0.3]; };
  const avisa = m => { if (!dicho && malos >= 4 && m > LENTO && !(tope && Math.abs(m - 1 / 30) < 0.0012)) { dicho = true; alLento(); } return false; };
  return {
    get escala() { return escala; }, pon(x) { escala = x; olvida(); }, olvida,
    /** Otro sitio: lo que no servía en el anterior puede servir en este. */
    nuevo() { olvida(); malos = buenos = mudo = subida = vueltas = 0; antes = baja = null; tope = subio = false; aguanta = PRONTO; calma = CALMA; },
    /** `dt`: segundos de verdad desde la imagen anterior. Devuelve true si la escala ha cambiado. */
    paso(dt) {
      // recién abierto, la tarjeta aún anda subiendo cosas: ese primer rato no dice cómo va a ir
      if (calma > 0) { calma -= dt; return false; }
      if (dt > 4) { olvida(); return false; } v.push(dt); t += dt; if (t < 1.2 || v.length < 4) return false; const [m, iguales] = mide(); olvida(); if (iguales) ritmo = Math.min(ritmo, m);
      if (m > (iguales ? LENTO : BIEN)) {
        buenos = 0; malos++; if (baja && ++baja.n > 3) baja = null; if (tope) return avisa(m); if (malos < 2 && m < LEJOS) return false;
        // si bajar no arregla nada (un móvil que ahorra batería y se queda en treinta, o que va justo de procesador), se vuelve a la imagen buena
        const abajo = escala <= min + 1e-3; if (antes && m > antes.m * 0.93) { if ((++mudo >= 2 || abajo) && antes.desde > escala + 0.02) { escala = antes.desde; tope = true; malos = mudo = 0; antes = baja = null; return true; } } else mudo = 0;
        if (abajo) { antes = null; return avisa(m); } if (subio) aguanta = Math.min(aguanta * (subida > 0 ? 3 : 2), 400); subio = false; subida = 0;   // cada vez que subir sale mal, se tarda más en volver a probar
        // casi una tercera parte de lo que cuesta una imagen no depende de cuántos píxeles tenga
        antes = { m, desde: mudo ? antes.desde : escala }; baja = { m, e: escala, desde: baja?.desde ?? escala, n: 0 }; escala = Math.max(min, escala * Math.min(0.94, Math.max(0.66, Math.sqrt(Math.max(0, (META / m - 0.3) / 0.7))))); malos = 0; return true;
      }
      malos = mudo = 0; antes = null; const b = baja; baja = null;
      // ha mejorado mucho más de lo que se gana quitando píxeles: era algo de paso, y se vuelve a la imagen de antes
      if (b && vueltas < 2 && m < 0.7 * b.m * (escala / b.e) ** 2) { vueltas++; escala = b.desde; buenos = 0; subida = 8; subio = true; return true; }
      if (subida > 0) subida--; if ((m < 1 / 57 || iguales && m < ritmo * 1.03) && escala < 1 && ++buenos >= aguanta) { escala = Math.min(1, escala * 1.1); buenos = 0; subida = 8; subio = true; return true; } return false;
    },
  };
}
