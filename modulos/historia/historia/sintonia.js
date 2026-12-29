// sintonia.js · Buscar una señal en el dial. Solo cuentas: ni luces ni sonidos. Cada sonda se deja encontrar a su manera, y esa manera ya dice cómo es.
//   const X = crearSintonia([{ id, dial, modo, abierta }, …], { d })
//   X.paso(dt, giro) → { d, senal, k, cogida, claro, ruido, quieta }      `giro`: cuánto se ha movido el mando en este fotograma, en trozos de dial
//   `vista`: su capítulo ya está contado. Se la puede volver a coger, pero ya no se cruza con las demás: ni tira de la aguja, ni viene, ni aparece, ni le da la vuelta al mando. Y si la aguja se quedó en ella, al sentarse resbala a un sitio callado: si no, se cogería sola otra vez.
//   Cuando `cogida` llega a 1, ya está: X.fija = id.
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = x => { x = lim(x); return x * x * (3 - 2 * x); };

/** ancho: lo fino que hay que ser · hace: segundos que hay que tenerla cogida · iman: lo que ayuda el dial a quedarse en ella */
export const MODOS = {
  parte: { ancho: 0.017, hace: 1.4, iman: 3.2 },          // normal y corriente
  repite: { ancho: 0.034, hace: 0.9, iman: 4 },           // no para de decirlo: la más fácil
  callada: { ancho: 0.021, hace: 2.4, iman: 3 },          // no suena: a su alrededor se calla el ruido
  deriva: { ancho: 0.02, hace: 1.4, iman: 0 },            // si corres detrás, corre; si te paras cerca, viene
  cerrada: { ancho: 0.017, hace: 4.2, iman: 3.4, quieta: true }, // seis pétalos: se abren de uno en uno mientras no se toque nada
  garabato: { ancho: 0.02, hace: 1.6, iman: 0 },          // no se la encuentra: aparece ella cuando se deja de buscar
  dormida: { ancho: 0.02, hace: 5, iman: 3.4, quieta: true },    // hay que esperar sin tocar
  entera: { ancho: 0.018, hace: 7.3, iman: 3.4 },         // hay que oírla hasta el final
  reves: { ancho: 0.018, hace: 1.4, iman: 3.2 },          // cerca de ella, la aguja va al revés
  lejos: { ancho: 0.02, hace: 2.2, iman: 3.2 },           // va y viene, como un faro
  corrige: { ancho: 0.0062, hace: 1.8, iman: 1.2 },       // hay que afinar mucho
};
const FARO = 7.3, CERCA = 0.72;

export function crearSintonia(senales, { d = 0.5 } = {}) {
  const l = senales.map(s => { const modo = s.vista && ['deriva', 'garabato', 'reves'].includes(s.modo) ? 'parte' : s.modo || 'parte', m = MODOS[modo] || MODOS.parte; return { ...s, m: s.vista ? { ...m, iman: 0 } : m, modo, x: s.dial, k: 0 }; });
  const cae = (s, q) => Math.abs(q - s.x) < s.m.ancho * (s.vista ? 1.6 : 1.95), callado = q => { for (let i = 0; i < 400; i++) for (const p of [q - i / 400, q + i / 400]) if (p > 0.01 && p < 0.99 && !l.some(s => cae(s, p))) return p; return null; };   // el sitio más cercano donde no llega el imán de ninguna
  const X = { d, v: 0, t: 0, quieta: 0, senal: null, k: 0, cogida: 0, claro: 0, ruido: 1, fija: null, senales: l, resbala: l.some(s => s.vista && cae(s, d)) ? callado(d) : null,
    paso(dt, giro = 0) {
      if (X.resbala != null) { X.resbala = lim(X.resbala + giro); X.d = lim(X.d + giro + (X.resbala - X.d) * (1 - Math.exp(-dt * 5))); X.quieta = X.cogida = 0; if (Math.abs(X.resbala - X.d) < 0.0012) { X.d = X.resbala; X.resbala = null; } giro = 0; }
      X.t += dt; if (X.fija) { X.k += (1 - X.k) * (1 - Math.exp(-dt * 6)); X.ruido += (0 - X.ruido) * (1 - Math.exp(-dt * 4)); X.claro = 1; return X; }
      for (const s of l) if (s.modo === 'reves') { const q = Math.abs(X.d - s.x); if (!s.abierta || q > 0.05) s.reves = false; else if (q < 0.036 && X.quieta > 0.12) s.reves = true; if (s.reves) giro = -giro; }   // se da la vuelta cuando la mano se para donde ya se ven sus letras, y no vuelve a su ser hasta salir del todo. De largo se pasa sin enterarse: si no, cortaba el dial en dos y no había quien llegara a las de la izquierda
      const antes = X.d; X.d = lim(X.d + giro); X.v += ((dt > 0 ? (X.d - antes) / dt : 0) - X.v) * (1 - Math.exp(-dt * 12)); X.quieta = Math.abs(giro) > 0.00012 ? 0 : X.quieta + dt;
      let mejor = null; const otra = l.some(s => s.modo !== 'garabato' && Math.abs(X.d - s.x) < s.m.ancho * (s.vista || !s.abierta ? 0.65 : 1.7));
      for (const s of l) {
        const lejos = X.d - s.x, A = s.m.ancho;
        if (s.modo === 'deriva' && s.abierta) {
          if (X.quieta > 0.35 && Math.abs(lejos) < 0.12) s.x += lejos * (1 - Math.exp(-dt * 1.25)); else if (Math.abs(lejos) < 0.075 && Math.abs(X.v) > 0.02) s.x = lim(s.x + X.v * 1.3 * dt, Math.max(0.02, s.dial - 0.13), Math.min(0.98, s.dial + 0.13)); else if (Math.abs(lejos) > 0.16) s.x += (s.dial - s.x) * (1 - Math.exp(-dt * 0.8));
          s.k = Math.exp(-(((X.d - s.x) / A) ** 2));
        } else if (s.modo === 'garabato' && s.abierta) { const k = otra ? 0 : suave((X.quieta - 2.4) / 1.4); if (k > 0) s.x = X.d; else s.x = s.dial; s.k = k; }
        else s.k = Math.exp(-((lejos / A) ** 2));
        if (s.modo === 'lejos') s.k *= 0.45 + 0.55 * suave(Math.sin(((X.t % FARO) / FARO) * Math.PI * 2) * 1.6 + 0.35);
        if (!mejor || s.k > mejor.k) mejor = s;
      }
      if (X.quieta > 0.1 && mejor.m.iman && Math.abs(X.d - mejor.x) < mejor.m.ancho * 1.9) X.d += (mejor.x - X.d) * (1 - Math.exp(-dt * mejor.m.iman));
      const otraSenal = mejor.k > 0.02 ? mejor : null; if (X.senal !== otraSenal) { X.senal = otraSenal; X.cogida = 0; } X.k = mejor.k;
      const coge = mejor.k > CERCA && (!mejor.m.quieta || X.quieta > 0.35); X.cogida = lim(X.cogida + (coge ? dt / mejor.m.hace : -dt * (mejor.modo === 'lejos' ? 0.05 : 0.9))); if (!mejor.abierta) X.cogida = Math.min(X.cogida, 0.3);
      X.claro = !mejor.abierta ? Math.min(0.16, mejor.k * 0.16) : lim(suave((mejor.k - 0.12) / 0.8) * (0.42 + 0.58 * X.cogida)); X.ruido = 1 - 0.9 * suave(mejor.k * 1.1);
      if (X.cogida >= 1) { X.fija = mejor.id; X.claro = 1; } return X;
    },
    suelta() { X.fija = null; X.cogida = 0; X.quieta = 0; },
  };
  return X;
}
