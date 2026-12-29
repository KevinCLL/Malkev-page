// cuida.js · La resolución que aguanta cada aparato. Mide lo que tarda cada imagen y la ajusta: cuanto más lejos está de sesenta por segundo, más baja de golpe.
//   Sin three ni navegador, para probarlo con node: pruebas/cuida.mjs
export function crearCuida({ min = 0.55, alLento = () => {} } = {}) {
  const JUSTO = 1 / 47, LEJOS = 1 / 30, META = 1 / 56; let escala = 1, v = [], t = 0, malos = 0, buenos = 0, aguanta = 12, subida = 0, antes = null, mudo = 0, tope = false, dicho = false;
  const olvida = () => { v.length = 0; t = 0; };
  /** La media sin el diez por ciento peor: un parón suelto no es ir lento. */
  const media = () => { v.sort((a, b) => a - b); const n = Math.max(1, Math.floor(v.length * 0.9)); let s = 0; for (let i = 0; i < n; i++) s += v[i]; return s / n; };
  const avisa = m => { if (!dicho && malos >= 4 && !(tope && Math.abs(m - 1 / 30) < 0.0012)) { dicho = true; alLento(); } return false; };
  return {
    get escala() { return escala; }, pon(x) { escala = x; olvida(); }, olvida,
    /** Otro sitio: lo que no servía en el anterior puede servir en este. */
    nuevo() { olvida(); malos = buenos = mudo = subida = 0; antes = null; tope = false; },
    /** `dt`: segundos de verdad desde la imagen anterior. Devuelve true si la escala ha cambiado. */
    paso(dt) {
      if (dt > 4) { olvida(); return false; } v.push(dt); t += dt; if (t < 1.2 || v.length < 4) return false; const m = media(); olvida();
      if (m > JUSTO) {
        buenos = 0; malos++; if (tope) return avisa(m); if (malos < 2 && m < LEJOS) return false;
        // si bajar no arregla nada (un móvil que ahorra batería y se queda en treinta, o que va justo de procesador), se vuelve a la imagen buena
        const abajo = escala <= min + 1e-3; if (antes && m > antes.m * 0.93) { if ((++mudo >= 2 || abajo) && antes.desde > escala + 0.02) { escala = antes.desde; tope = true; malos = mudo = 0; antes = null; return true; } } else mudo = 0;
        if (abajo) { antes = null; return avisa(m); } if (subida > 0) { aguanta = Math.min(aguanta * 3, 400); subida = 0; }
        antes = { m, desde: mudo ? antes.desde : escala }; escala = Math.max(min, escala * Math.min(0.9, Math.max(0.66, Math.sqrt(META / m)))); malos = 0; return true;
      }
      malos = mudo = 0; antes = null; if (subida > 0) subida--; if (m < 1 / 57 && escala < 1 && ++buenos >= aguanta) { escala = Math.min(1, escala * 1.1); buenos = 0; subida = 8; return true; } return false;
    },
  };
}
