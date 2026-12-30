// cuida.js · La resolución que aguanta cada aparato. Mide lo que tarda cada imagen y la ajusta para ir a sesenta por segundo sin saltos: cuanto más lejos está, más baja de golpe.
//   Cambiarla a la vista cuesta un tirón, porque la tarjeta rehace todos sus lienzos. Por eso cambia poco: recuerda lo que aguantó cada sitio, y lo que haya que probar lo prueba, si puede, al entrar en uno, detrás de la cortina.
//   Sin three ni navegador, para probarlo con node: pruebas/cuida.mjs
export function crearCuida({ min = 0.55, alLento = () => {}, sabido = new Map() } = {}) {
  // a 56 de media, en una pantalla de sesenta ya salta una imagen de cada catorce, y se nota al mirar alrededor. Lo demás son ratos de 1,2 s seguidos yendo bien antes de volver a subir: PRONTO, si no se sabe nada; UN_RATO, en un sitio nuevo cuando ya se conocen otros; TARDE, si ya se ha visto que ahí no aguanta más
  const BIEN = 1 / 56, LENTO = 1 / 47, LEJOS = 1 / 30, META = 1 / 66, CALMA = 1.2, PRONTO = 8, UN_RATO = 60, TARDE = 200;
  let escala = 1, v = [], t = 0, malos = 0, buenos = 0, llevaba = 0, aguanta = PRONTO, seguro = 0, previa = 0, mejor = 0, paso = 1.25, antes = null, mudo = 0, tope = false, dicho = false, calma = CALMA, baja = null, vueltas = 0, ritmo = 1, sitio = '';
  const olvida = () => { v.length = 0; t = 0; };
  /**
   * Lo que tarda una imagen de media, y si van todas iguales, que entonces no salta ninguna y es el ritmo de la pantalla.
   * Lo que falta por píxeles se nota en muchas imágenes y de una en una: a sesenta, unas a 16,7 y otras a 33,3. Si unas cuantas tardan más del doble y medio que las demás, es que algo ha parado un momento (un sombreador nuevo, el equipo con otra faena), y con menos píxeles pararía igual: no cuentan.
   */
  const mide = () => { v.sort((a, b) => a - b); const n = v.length, q = v[n >> 1]; let k = n, s = 0; while (v[k - 1] > q * 2.5) k--; if (k < n * 0.67) k = n; for (let i = 0; i < k; i++) s += Math.min(v[i], q * 3); return [s / k, v[Math.floor(n * 0.94)] - v[Math.floor(n * 0.06)] < q * 0.3]; };
  const avisa = m => { if (!dicho && malos >= 4 && m > LENTO && !(tope && Math.abs(m - 1 / 30) < 0.0012)) { dicho = true; alLento(); } return false; };
  const sube = a => { previa = escala; escala = Math.min(1, a); buenos = llevaba = 0; seguro = 4; return true; };
  return {
    get escala() { return escala; }, pon(x) { escala = x; olvida(); }, olvida,
    /** Se va de un sitio: apunta lo que aguantaba. Lo que no servía en él puede servir en el siguiente, menos en un aparato que no pasa de treinta haga lo que haga. */
    nuevo() { if (sitio) sabido.set(sitio, { e: seguro > 0 ? previa : escala, aguanta, buenos: seguro > 0 ? 0 : buenos }); sitio = ''; olvida(); malos = buenos = llevaba = mejor = mudo = seguro = vueltas = 0; antes = baja = null; tope = tope && ritmo > 1 / 40; aguanta = PRONTO; paso = 1.25; calma = CALMA; },
    /** Entra en otro, aún detrás de la cortina. Si ya se ha estado, con lo que aguantaba, o con algo más si lleva un buen rato yendo bien; si no, con lo más que haya aguantado en alguno. Devuelve la escala. */
    entra(id) { const s = sabido.get(id); sitio = id; olvida(); if (tope) return escala; if (s) { escala = s.e; aguanta = s.aguanta; buenos = s.buenos; if (escala < 1 && buenos >= aguanta / 2) sube(escala * 1.12); } else if (sabido.size) { for (const x of sabido.values()) escala = Math.max(escala, x.e); aguanta = UN_RATO; paso = 1.12; } return escala; },
    /** `dt`: segundos de verdad desde la imagen anterior. Devuelve true si la escala ha cambiado. */
    paso(dt) {
      // recién abierto, la tarjeta aún anda subiendo cosas: ese primer rato no dice cómo va a ir
      if (calma > 0) { calma -= dt; return false; }
      if (dt > 4) { olvida(); return false; } v.push(dt); t += dt; if (t < 1.2 || v.length < 4) return false; const [m, iguales] = mide(); olvida(); if (iguales) ritmo = Math.min(ritmo, m);
      if (m > (iguales ? LENTO : BIEN)) {
        buenos = 0; malos++; if (baja && ++baja.n > 3) baja = null; if (tope) return avisa(m); if (malos < 2 && m < LEJOS) return false;
        // se acaba de subir y no lo aguanta: a la de antes, que sí, y se tarda más en volver a probar
        if (seguro > 0) { seguro = malos = llevaba = mejor = 0; paso = 1.12; aguanta = Math.max(TARDE, Math.min(aguanta * 3, 600)); if (m < LEJOS) { escala = previa; return true; } }
        // si bajar no arregla nada (un móvil que ahorra batería y se queda en treinta, o que va justo de procesador), se vuelve a la imagen buena
        const abajo = escala <= min + 1e-3; if (antes && m > antes.m * 0.93) { if ((++mudo >= 2 || abajo) && antes.desde > escala + 0.02) { escala = antes.desde; tope = true; malos = mudo = 0; antes = baja = null; return true; } } else mudo = 0;
        if (abajo) { antes = null; return avisa(m); }
        // Si llevaba un buen rato yendo bien así, puede ser algo de paso: se vuelve a probar en medio minuto, y con la misma. Si no, es que este sitio no da para más
        if (llevaba >= 20) mejor = escala; else if (mejor && llevaba) mejor = 0; llevaba = 0; aguanta = mejor ? 30 : Math.max(aguanta, TARDE); paso = 1.12;
        // casi una tercera parte de lo que cuesta una imagen no depende de cuántos píxeles tenga
        antes = { m, desde: mudo ? antes.desde : escala }; baja = { m, e: escala, desde: baja?.desde ?? escala, n: 0 }; escala = Math.max(min, escala * Math.min(0.94, Math.max(0.66, Math.sqrt(Math.max(0, (META / m - 0.3) / 0.7))))); malos = 0; return true;
      }
      malos = mudo = 0; antes = null; llevaba++; const b = baja; baja = null;
      // ha mejorado mucho más de lo que se gana quitando píxeles: era algo de paso, y se vuelve a la imagen de antes
      if (b && vueltas < 2 && m < 0.7 * b.m * (escala / b.e) ** 2) { vueltas++; aguanta = PRONTO; mejor = 0; return sube(b.desde); }
      // y si aguanta lo que se subió, la siguiente vez se sube más
      if (seguro > 0 && --seguro === 0) paso = Math.min(1.4, paso + 0.15); if ((m < 1 / 57 || iguales && m < ritmo * 1.03) && escala < 1 && ++buenos >= aguanta) { const a = mejor || escala * paso; mejor = 0; return sube(a); } return false;
    },
  };
}
