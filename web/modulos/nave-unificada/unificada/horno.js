//# allFunctionsCalledOnLoad
// Luz horneada que no hay que volver a calcular.
//
// El camarote calcula la luz de cada vértice lanzando rayos: varios segundos de procesador en cada visita para obtener siempre
// lo mismo. Aquí se guarda el resultado (unificada/horno/<módulo>-<calidad>.js, que genera humo/hornear.cjs) y el módulo lo lee.
// Cada pieza se reconoce por su número de vértices y por la suma de sus coordenadas: si el módulo cambia, las piezas distintas
// se vuelven a calcular en la página, como antes, y las demás se aprovechan. Hay que regenerarlo cuando `piezas` diga que faltan.

const cajas = new Map(), notas = new Map(), cuenta = {};
const suma = geo => { const p = geo.attributes.position, a = p.array, s = [0, 0, 0]; for (let i = 0; i < p.count; i++) { s[0] += a[i * 3]; s[1] += a[i * 3 + 1]; s[2] += a[i * 3 + 2]; } return s; };
const igual = (a, b, n) => Math.abs(a - b) < .02 + n * 2e-7;      // un cubo pequeño movido un milímetro ya no cuadra
const CANALES = 6;                                                // cuatro grupos de luz, oclusión y sombra del techo

/** Guardado: un byte por canal, con la raíz (los tonos bajos son los que se notan), y el máximo de cada canal aparte. */
function abrir({ piezas, datos }) {
  const t = atob(datos), b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) b[i] = t.charCodeAt(i);
  let d = 0; return piezas.map(([n, x, y, z, ...max]) => { const q = { n, s: [x, y, z], max, b: b.subarray(d, d + n * CANALES) }; d += n * CANALES; return q; });
}
function cerrar(geos) {
  const piezas = [], trozos = []; let total = 0;
  for (const g of geos) {
    const n = g.attributes.position.count, L = g.attributes.aLuz.array, S = g.attributes.aSomb.array, max = Array(CANALES).fill(1e-6), b = new Uint8Array(n * CANALES);
    const v = (i, c) => (c < 4 ? L[i * 4 + c] : S[i * 2 + c - 4]);
    for (let i = 0; i < n; i++) for (let c = 0; c < CANALES; c++) max[c] = Math.max(max[c], v(i, c));
    for (let c = 0; c < CANALES; c++) for (let i = 0; i < n; i++) b[c * n + i] = Math.round(255 * Math.sqrt(Math.max(0, v(i, c)) / max[c]));
    piezas.push([n, ...suma(g).map(x => +x.toFixed(4)), ...max.map(x => +x.toFixed(5))]); trozos.push(b); total += b.length;
  }
  const todo = new Uint8Array(total); let d = 0; for (const b of trozos) { todo.set(b, d); d += b.length; }
  let t = ''; for (let i = 0; i < todo.length; i += 8192) t += String.fromCharCode(...todo.subarray(i, i + 8192));
  return { piezas, datos: btoa(t) };
}

export function crearHorno() {
  const anotando = !!window.MALKEVNIA_HORNO_NOTA;                  // humo/hornear.cjs: se calcula todo y se toma nota
  return {
    async traer(modulo, calidad) {
      if (anotando || cajas.has(modulo)) return; cajas.set(modulo, []); cuenta[modulo] = { calidad, guardadas: 0, calculadas: 0 };
      try { cajas.set(modulo, abrir((await import(new URL(`./horno/${modulo}-${calidad}.js`, import.meta.url).href)).default)); } catch (e) { console.info(`[horno] ${modulo} en «${calidad}»: sin luz guardada`, e?.message || ''); }
    },
    /** La luz guardada de esta geometría, o null si hay que calcularla. */
    leer(modulo, geo) {
      const c = cuenta[modulo]; if (anotando || !c) return null;
      const n = geo.attributes.position.count, s = suma(geo), q = cajas.get(modulo).find(p => p.n === n && igual(p.s[0], s[0], n) && igual(p.s[1], s[1], n) && igual(p.s[2], s[2], n));
      if (!q) { c.calculadas++; return null; }
      c.guardadas++; const luz = new Float32Array(n * 4), somb = new Float32Array(n * 2), tabla = new Float32Array(256);
      for (let k = 0; k < CANALES; k++) {
        for (let v = 0; v < 256; v++) tabla[v] = (v / 255) ** 2 * q.max[k];
        const b = q.b.subarray(k * n, (k + 1) * n); if (k < 4) for (let i = 0; i < n; i++) luz[i * 4 + k] = tabla[b[i]]; else for (let i = 0; i < n; i++) somb[i * 2 + k - 4] = tabla[b[i]];
      }
      return { luz, somb };
    },
    guardar(modulo, geos) { if (anotando) notas.set(modulo, cerrar(geos)); else cajas.set(modulo, []); },    // ya no hace falta: se suelta la memoria
    /** Lo que un módulo guarda entero en un fichero suyo (unificada/horno/<nombre>.js), o null si no está. */
    entero: nombre => (anotando ? null : import(new URL(`./horno/${nombre}.js`, import.meta.url).href).then(m => m.default, () => null)),
    nota: modulo => notas.get(modulo), piezas: cuenta,
  };
}
