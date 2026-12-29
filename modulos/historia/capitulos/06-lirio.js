// 06-lirio.js · «Cómo era la luz». Gélida: una biblioteca de hielo, seis colores que se suman en un atril, un libro con once ciclos de retraso y otro que está debajo de un gato.
import * as THREE from 'three';
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { cajaRedonda } from '../motor/formas.js';
import { lineal } from '../motor/obra.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), caja = (a, b, c) => new THREE.BoxGeometry(a, b, c), en = (x = 0, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);
/** Las seis cortinas, por el orden del sitio. Hablan desde arriba; la de brasa, hasta que baja, desde más lejos. */
const LEE = 0, COPIA = 1, COMENTA = 2, ORDENA = 4, PRESTA = 5, QUIEN = [['La que lee', '#c481ff'], ['La que copia', '#3fedff'], ['La que comenta', '#59ffa6'], ['La otra que lee', '#ff89d3'], ['La que ordena', '#ffb347'], ['La que presta', '#ff7f5c']].map(([nombre, color], i) => ({ id: 'aurora' + i, nombre, color, medio: 'desde arriba', ritmo: 40, voz: { hz: 1150 - i * 110, baile: 0.4, forma: 'sine', dura: 0.15, fuerza: 0.42, cada: 5, eco: 1 } }));
/** Qué se dice de cada color cuando no llega: primero se insinúa y luego se dice. */
const ORDEN = ['violeta', 'turquesa', 'verde', 'rosa', 'ambar', 'brasa'], AYUDA = {
  violeta: [LEE, 'La mía llega recta desde la entrada, si nadie se pone en medio.', 'La lente violeta está a la izquierda de la entrada. Cógela y mira al cristal del atril.'],
  turquesa: [COPIA, 'Delante de la mía hay una hoja escrita. La luz pasa, pero llega leída.', 'Gira la hoja que hay cerca del atril hasta que quede de canto. Después, recta.'],
  verde: [COMENTA, 'La mía está arriba, por la escalera. Desde allí no se ve el atril. Se ve otra cosa.', 'Del techo cuelga una hoja en blanco. Apunta la verde ahí, y ella la baja al atril.'],
  rosa: [COMENTA, 'La de rosa tiene tres biombos delante. Pero una hoja en blanco devuelve la luz.', 'Pasa las páginas del libro grande hasta la cuatro. Está en blanco. Apunta la rosa ahí.'],
  ambar: [ORDENA, 'Mi lente está detrás de la puerta azul. No tiene llave. Tiene color.', 'Violeta y turquesa, juntas en el cristal de encima de la puerta, hacen azul.'],
  brasa: [PRESTA, 'Mi lente está fuera. Entro por donde entra el frío.', 'Sal al mirador, coge mi lente y mira al atril por el hueco del ventanal.'],
};
const FRIO = { raiz: 130.81, compas: 14.6, brillo: 640, fuerza: 0.3, densidad: 0.8, acordes: [[-15, 4, 7, 11], [-19, -3, 4, 12], [-22, 2, 5, 12], [-20, -1, 7, 11]] }, CALIDO = { ...FRIO, brillo: 900, fuerza: 0.4, densidad: 1.2, acordes: [[-12, 4, 7, 16], [-19, 0, 9, 16], [-15, 4, 12, 19], [-17, 2, 11, 14]] };

/** Un libro de pie, con la portada hacia +z y el lomo a la izquierda: así, en la mano, se le ve la cara. */
function libro(S, { w, h, g, tapa, tinta, lineas }) {
  const px = 760, portada = S.lamina(Math.round(w * px), Math.round(h * px), (c, a, b) => {
    c.fillStyle = tapa; c.fillRect(-2, -2, a + 4, b + 4); c.strokeStyle = c.fillStyle = tinta; c.lineWidth = 2.4; c.strokeRect(9, 9, a - 18, b - 18); c.lineWidth = 1; c.strokeRect(14, 14, a - 28, b - 28); c.textAlign = 'center'; c.textBaseline = 'middle'; const n = lineas.length;
    lineas.forEach(([t, q, peso = 700], i) => { let k = q * b; c.font = `${peso} ${k}px "Exo 2", system-ui, sans-serif`; const m = c.measureText(t).width; if (m > a - 44) c.font = `${peso} ${k = k * (a - 44) / m}px "Exo 2", system-ui, sans-serif`; c.fillText(t, a / 2, b * (0.5 + (i - (n - 1) / 2) * 0.17)); });
  }, { rugosidad: 0.75 }), tela = { base: 'tela', color: tapa };
  return [[cajaRedonda(w, h, 0.005, 0.002, 1), tela, en(0, 0, g / 2 - 0.0025)], [cajaRedonda(w, h, 0.005, 0.002, 1), tela, en(0, 0, 0.0025 - g / 2)], [cajaRedonda(0.006, h, g, 0.002, 1), tela, en(-w / 2 + 0.002, 0, 0)], [caja(w - 0.016, h - 0.014, g - 0.01), 'papel', en(0.002, 0, 0)], [new THREE.PlaneGeometry(w - 0.012, h - 0.012), portada, en(0.002, 0, g / 2 + 0.0007)]];
}
/** Lo tumba boca arriba sobre lo que haya en `m`. */
const tumbado = (m, g, giro = 0) => m.clone().multiply(new THREE.Matrix4().makeRotationY(giro)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, g / 2 + 0.001, 0));

/** La luz que parte un pétalo: seis colores en abanico sobre la nieve. */
function abanico(S, colores) {
  const n = 24, P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * 1.25; for (const [r, v] of [[0.05, 0], [1.15, 1]]) { P.push(Math.sin(a) * r, 0, Math.cos(a) * r); U.push(i / n, v); } if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const u = { uK: { value: 0 }, uC: { value: colores.map(c => V(...lineal(c))) } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vU; uniform float uK; uniform vec3 uC[6]; float franja(float x, float i){ return smoothstep(i - .12, i + .12, x)*smoothstep(i + 1.12, i + .88, x); } void main(){ float x = clamp(vU.x, 0., 1.)*6., v = clamp(vU.y, 0., 1.), q = 1. - v; vec3 c = uC[0]*franja(x, 0.) + uC[1]*franja(x, 1.) + uC[2]*franja(x, 2.) + uC[3]*franja(x, 3.) + uC[4]*franja(x, 4.) + uC[5]*franja(x, 5.); float a = uK*q*sqrt(q)*smoothstep(0., .04, v)*smoothstep(0., .5, x)*smoothstep(6., 5.5, x)*.94; gl_FragColor = vec4(c*a*1.15, a); }' }));
  m.renderOrder = 6; m.visible = false; S.propio(m); return { malla: m, get k() { return u.uK.value; }, set k(x) { u.uK.value = x; m.visible = x > 0.002; } };
}

export const capitulo = {
  id: 'lirio', n: 6, titulo: 'Cómo era la luz', sonda: 'lirio', recuerdo: 'lirio',
  senal: { texto: 'Aquí la luz es buena. Me quedo.', dial: 0.05 },
  mundo: { nombre: 'Gélida', donde: 'Albor Pálido · polo norte', aspecto: { tipo: 'hielo', a: '#0a3550', b: '#2c86a8', c: '#8fc4da', bandas: 0, nubes: 0.08, mar: 0.4, hielo: 0.5, luces: 0, relieve: 0.6, crateres: 5, anillo: '#a9cfe6', aire: '#7fe0cf' } },
  sitio: () => import('../sitios/gelida.js'), luz: new URL('../sitios/gelida.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    await C.charla([
      ['ada', 'Lirio. Ciclo 199. Salió la primera de las trece, y lo recuerda en todas sus fichas.', { gesto: 'saludo' }],
      ['vega', 'Está en Gélida, de cara a Albor Pálido. En el 993 cerró los pétalos y no ha vuelto a abrir.'],
      ['vega', 'Cerrada no oye la radio. Los Aurorales se ofrecen a llamarla. A su manera.'],
      ['ada', '¿Los de la Biblioteca de Hielo? Entonces llévales esto. Es suyo. Vencía en el ciclo 1015.', { gesto: 'duda' }],
      () => { C.S.sonido.golpe({ tipo: 'tela', fuerza: 0.4 }); }, 0.5,
      ['ada', 'En mano, por favor. En la ranura se doblan las esquinas.'],
      ['tuerca', 'Once ciclos de retraso. La del archivo. Hmpf. Y luego el desordenado soy yo.'],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Un año de Gélida son noventa y dos de los nuestros. Allí, Lirio cerró hace cuatro meses.'],
    ['ada', 'Habla bajito cuando llegues. El hielo lo repite todo y hay gente leyendo.'],
    ['tuerca', 'El gato pesa hoy dos kilos más que la última vez. Y no es de comer.'],
    ['sputnik', 'Mrrau. «Pelo de invierno.»'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos, piezas }) {
    const p = puntos.punta, sonda = crearSonda(S, 'lirio', { en: { x: p.x, y: p.y, z: p.z, ry: Math.atan2(0.11, -1) } }), gato = ponerGato(S, { en: { x: -0.7, y: 0, z: 13.2, ry: Math.PI } }), recuerdo = crearRecuerdo(S, 'lirio', { en: { x: -1.2, y: 0, z: -68.4, e: 2 }, oculto: true, tam: 0.16 });
    const deAda = S.movil(libro(S, { w: 0.17, h: 0.235, g: 0.032, tapa: '#7a2f3a', tinta: '#f0d9a0', lineas: [['La puntualidad', 0.105], ['Una historia breve', 0.07, 500]] }), null, { en: tumbado(piezas.apoyo, 0.032) }); deAda.visible = false;
    const g = puntos.gato, m = tumbado(piezas.sillon.m.clone().setPosition(g), 0.05, 0.38), deSputnik = S.objeto({ id: 'libro-sputnik', partes: libro(S, { w: 0.38, h: 0.29, g: 0.05, tapa: '#2f5f59', tinta: '#e9dfc4', lineas: [['Cajas del mundo', 0.13], ['Tomo II', 0.085, 500]] }), en: m, titulo: 'Cajas del mundo, tomo II', nota: 'Prestado en el 1019 al carné número 2. La página de las de cartón está muy leída. Y muy dormida.', llevar: true, tam: 0.42, texto: 'Coger el libro', textoLlevar: 'Llevarlo al mostrador' });
    deSputnik.grupo.visible = false; deSputnik.usar.activo = false; return { sonda, gato, recuerdo, deAda, deSputnik, luces: abanico(S, ['#ff5a3a', '#ffb347', '#59ffa6', '#3fedff', '#a86bff', '#ff89d3']) };
  },

  // ——— en Gélida ———
  async jugar(C) {
    const { S, M, sonda, gato, puntos, piezas, cosas } = C, H = piezas.haces, A = piezas.auroras, B = piezas.blanco, est = C.estado, vistos = est.vistos ||= {}, dichas = est.dichas ||= {}, ya = p => C.partida.hecho('lirio', p), SOFA = puntos.gato, camas = { x: SOFA.x, y: SOFA.y + 0.052, z: SOFA.z };
    /** Un Auroral dice algo: silba, se agita y se le entiende. */
    const dice = (i, texto, o = {}) => [() => { piezas.silba(i, 0.6); }, [o.lejos ? { ...QUIEN[i], medio: 'desde el otro polo' } : QUIEN[i], texto, o]];
    /** De paso y una sola vez. Si llega tarde, se calla. */
    const suelta = (k, ...l) => { if (dichas[k]) return; dichas[k] = 1; C.guarda(); C.aparte(() => C.radio(l, { siempre: false })); };
    piezas.delOtroPolo(ya('prestamo') ? 2 : ya('mostrador') ? 1 : 0); C.musica(ya('blanco') ? CALIDO : FRIO); sonda.mirar(null); gato.sigue(true); H.abre = 0;
    /** El borde de las cortinas toma un momento el color de lo que lleva puesto quien llega. */
    const saluda = async () => { const a = A.tinta.map(t => t.clone()), b = V(...lineal('#8f5cff')); await C.anima(4.2, k => { const q = Math.sin(Math.PI * k); A.tinta.forEach((t, i) => t.copy(a[i]).lerp(b, q * 0.92)); }, k => k); };
    /** Un libro que va de la mano a su sitio. */
    const deLaMano = async (g, a, seg = 1) => { const c = M.camara, p0 = V(0.14, -0.2, -0.5).applyMatrix4(c.matrixWorld), q0 = c.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0.25, 0))), p1 = V(), q1 = new THREE.Quaternion(); a.decompose(p1, q1, V()); g.position.copy(p0); g.quaternion.copy(q0); g.visible = true; await C.anima(seg, k => { g.position.lerpVectors(p0, p1, k); g.position.y += Math.sin(Math.PI * k) * 0.12; g.quaternion.slerpQuaternions(q0, q1, k); }); };
    let dormido = false; const duerme = () => { gato.sigue(false); gato.en({ ...camas, ry: piezas.giroSillon + 0.5 }); gato.tumba(); dormido = true; };
    const libroPuesto = () => { piezas.sillon.uso.activo = false; cosas.deSputnik.grupo.visible = true; }; if (ya('entrar') && !ya('prestamo')) { duerme(); libroPuesto(); }
    C.aparte(async () => { await C.evento('timbre'); suelta('timbre', ...dice(ORDENA, 'Ya vamos. Bueno, ya estamos. Pero qué bien suena.')); });

    // 1 · por la grieta y la galería
    await C.paso('entrar', async () => {
      C.rumbo('Entra en la Biblioteca de Hielo.'); C.pistas([[60, 'vega', 'Se entra por la grieta de los dos faroles. Dentro hace más luz que fuera.']]);
      C.aparte(async () => { await C.espera(6); C.aparte(() => C.radio([['sputnik', 'Mrrp. «Voy cogiendo sitio.»']])); await C.vivo(gato.ve([[0.2, 8], [0, 1], [0, -12], [0, -26], [0, -38], [2.4, -45.2], [5.2, -49.6], [6.85, -52.9]].map(([x, z]) => ({ x, y: 0, z })), { v: 3.7 })); await C.vivo(gato.salta(camas, { alto: 0.3, espera: 0.3 })); libroPuesto(); await C.vivo(gato.encara({ x: camas.x - 3, y: 0, z: camas.z + 1.6 }, 0.5)); gato.tumba(); dormido = true; });
      C.deCamino([
        { tras: 4.4, di: async () => { C.aparte(saluda); await C.radio([['vega', 'Ahí arriba están los Aurorales. Se les ha puesto el borde de tu color. Te saludan.'], ['pulcro', '¡Bip! ¡A mí me saludaron de blanco! ¡Me duró una semana!']]); } },
        { cerca: { x: 0, z: -9 }, radio: 5, di: [['ada', 'Baja la voz. Este pasillo todavía repite un estornudo del ciclo 871.']] },
        { cerca: { x: 0, z: -25 }, radio: 5, di: [['tuerca', 'Menos ciento ochenta y ocho fuera, y aquí ni una corriente. Hmpf. Alguien sabe de juntas.']] },
      ]);
      await C.hasta(() => S.capitan.pos.z < -39);
    });

    // 2 · el mostrador: un libro que vuelve en mano
    await C.paso('mostrador', async () => {
      C.rumbo('Deja el libro de Ada en el mostrador.'); C.pistas([[40, 'ada', 'El mostrador está al fondo, a la derecha. Tiene una lámpara verde.'], [85, 'ada', 'Encima, al lado del timbre. En la ranura no, por favor.']]);
      C.deCamino([{ cerca: 'atril', radio: 7, di: dice(COMENTA, 'Botas. Qué bien suenan. Hacía siete ciclos que no entraban unas.') }]);
      await C.toque({ id: 'libro-ada', en: puntos.apoyo, texto: 'Dejar el libro de Ada', radio: 2.1, tol: 0.5 }); C.rumbo(null); C.deCamino(null); await deLaMano(cosas.deAda, piezas.apoyo); S.sonido.golpe({ tipo: 'madera', en: puntos.apoyo, fuerza: 0.35 }); await C.espera(0.7); piezas.delOtroPolo(1, 3);
      await C.charla([1.2,
        ...dice(ORDENA, 'Carné de Ada. «La puntualidad. Una historia breve». Vencía en el 1015.'), ['ada', 'Se me hizo larga.'],
        ...dice(ORDENA, 'Vuelve en mano y sin una esquina doblada. Retiro lo que pone en su ficha.'), ['ada', '¿Qué pone en mi ficha?'], ...dice(COMENTA, 'Qué tiempo más bueno hace.'), 0.5,
        ...dice(COPIA, 'Venís por la de los pétalos. Se la llama con una luz que no tenga apuntada.'), ...dice(COMENTA, 'Tiene mil doscientas seis.'),
        ...dice(LEE, 'El blanco entero no lo tiene. Cada una presta su color, y se juntan en el atril.'),
      ], { mira: false });
      C.aparte(() => C.radio([...dice(ORDENA, 'Somos seis. La de brasa no baja: le deben tres libros. No señalo a nadie.'), ['sputnik', 'Miau. «Yo duermo.»']]));
    }, { hecho: () => { piezas.delOtroPolo(1); cosas.deAda.visible = true; }, en: { x: 0.4, y: 0, z: -41.5, yaw: 0 } });

    // 3 · los colores, y lo que hay debajo del gato
    let busca = !!est.busca, enMano = false, van = 0, antes = null, tapado = 0;
    const rumbo = () => { const n = H.ids.length, t = enMano ? 'Echa el libro en la ranura del mostrador.' : busca && !ya('prestamo') ? 'Encuentra un libro de los que debe Sputnik.' : n ? `Junta los colores en el atril. Van ${n} de 6.` : 'Junta los colores en el atril.'; if (t !== rumbo.t) C.rumbo(rumbo.t = t); };
    const ayuda = () => {
      if (enMano) return C.pistas([[40, 'ada', 'La ranura pone «Devoluciones». Está en el mostrador, al lado de donde dejaste el mío.']]);
      if (busca && !ya('prestamo')) return C.pistas([[35, 'ada', 'A un gato se le busca por el ronroneo. Y a un libro suyo, debajo.'], [75, 'vega', 'Sputnik duerme en el sillón turquesa, junto a la estufa.'], [120, 'ada', 'Mira debajo de Sputnik. Con tacto.']]);
      const falta = ORDEN.filter(id => H.lentes[id].on && !H.ids.includes(id)), nueva = falta.find(id => !vistos[id]), id = nueva || falta[0]; if (!id) return C.pistas(null); const [i, a, b] = AYUDA[id], di = l => () => C.radio(l, { siempre: false });
      C.pistas(nueva ? [[60, di(dice(i, a))], [125, di(dice(i, b))]] : [[45, di(dice(COPIA, 'Ya han pasado todas por el atril. Solo falta que coincidan.'))], [95, di(dice(i, b))]]);
    };
    const mira = dt => {   // lo que se comenta mientras se guían los rayos
      const ids = H.ids, clave = ids.join(); if (clave !== antes) {
        antes = clave; const n = ids.length, sube = n > van; van = n; let nuevo = false; for (const id of ids) if (!vistos[id]) vistos[id] = nuevo = true; if (nuevo) C.guarda(); if (B.hecho) return; rumbo(); ayuda();
        if (sube) { if (n === 1) suelta('uno', ...dice(COPIA, 'Una. El cristal del atril la guarda. Trae otra y verás.')); else if (n === 2) suelta('dos', ...dice(COMENTA, `Dos. Eso ya tiene nombre: ${H.nombre().toLowerCase()}.`)); else if (n === 3) suelta('tres', ...dice(LEE, 'Tres hacen una tarde. Lo pone en una hoja.')); else if (n === 4 && !ids.includes('ambar') && !ids.includes('brasa')) suelta('frio', ...dice(COPIA, 'Blanco frío. Es el de su estrella. Ese lo ve todos los días.')); else if (n === 5 && !ids.includes('ambar')) suelta('prisa', ...dice(ORDENA, 'Blanco con prisa. Falto yo.')); }
      }
      if (B.hecho || M.enCharla) return; const l = Object.values(H.lentes), c = S.capitan.pos; tapado = l.some(x => x.on && x.fin === 'capitan') ? tapado + dt : 0;
      if (tapado > 1.6) suelta('sombra', ...dice(COMENTA, 'Haces sombra. Muy buena, pero sombra.')); if (H.cogida?.id === 'rosa') suelta('rosa', ...dice(COMENTA, 'La de rosa no te va a contestar. Va por un capítulo bueno.')); if (l.some(x => x.on && x.lee && !['violeta'].includes(x.id)) && H.cogida) suelta('lee', ...dice(LEE, 'Así leemos nosotras: la luz pasa y la pared se entera.'));
      if (M.conLinterna && Math.hypot(c.x - puntos.atril.x, c.z - puntos.atril.z) < 3.4) suelta('pilas', ...dice(COPIA, 'Blanca, de pilas. Esa la tiene apuntada seis veces.')); if (piezas.catalejo.k > 0.97) suelta('catalejo', ['ada', 'Ahí está. De espaldas, con los pétalos juntos, mirando a su estrella.'], ...dice(COMENTA, 'Treinta y tres ciclos así. Una vez estornudó.'));
    };
    const quitaMira = C.vigila(mira), alPuesto = { x: 0.7, y: 0, z: -43.6, yaw: 0.06 };
    await C.paso('colores', async () => {
      rumbo(); ayuda(); C.deCamino([
        { cerca: 'puerta', radio: 4.2, cuando: () => !piezas.puerta.abierta && !M.enCharla, di: dice(ORDENA, 'La puerta no tiene llave. Tiene dos tintas. Detrás guardo lo mío.') },
        { cerca: { x: -14.6, y: 4.5, z: -49 }, radio: 4, alto: 2, di: dice(COMENTA, 'Aquí arriba está lo mío. Se ve todo, menos el atril.') },
        { cerca: { x: 1.3, y: 0, z: -69.6 }, radio: 3.4, cuando: () => !H.lentes.brasa.on, tras: 1.2, di: [['vega', 'Esta lente está apagada. Le falta la cortina de brasa.']] },
      ]);
      await C.todo([
        C.parte('cinco', async () => {
          await C.hasta(() => H.ids.length >= 5); if (ya('prestamo') || enMano) return; await C.espera(1.4); if (ya('prestamo') || enMano) return; C.aparte(async () => { await C.anima(0.9, k => { sonda.petalos = 0.16 * k; }); await C.espera(2.6); await C.anima(1.2, k => { sonda.petalos = 0.16 * (1 - k); }); });
          await C.charla([...dice(COPIA, 'Blanco, y le falta el fuego. Ese lo tiene: ciclo 612, una sala con la estufa apagada.'), ...dice(COMENTA, 'Ha movido un pétalo. Por educación.'), ...dice(PRESTA, 'No bajo. El carné número dos me debe tres libros.', { lejos: true }), ['sputnik', 'Mau. «Ese carné me suena. De otro gato.»'], ...dice(PRESTA, 'Con uno me vale.', { lejos: true })], { mira: false }); busca = est.busca = true; C.guarda(); rumbo(); ayuda();
        }),
        C.parte('prestamo', async () => {
          await C.hasta(() => dormido); const m = cosas.deSputnik.grupo; await C.toque({ id: 'bajo-gato', en: V(-0.2, -0.15, 0).applyMatrix4(m.matrixWorld), texto: 'Mirar debajo de Sputnik', radio: 2, tol: 0.42, atraves: true });
          const r = await C.elige('sputnik', 'Mrrp. «Aquí debajo solo hay sillón.»', ['Levanta un momento.', 'Asoma una esquina.', 'El sillón tiene título.'], { mira: false }); await C.charla([['sputnik', ['Miau. «Un momento son cuatro horas. Tú verás.»', 'Mau. «Es del sillón. Viene así.»', 'Mrrau. «Es un sillón muy leído.»'][r]]], { mira: false });
          gato.enPie(); await C.espera(0.5); await C.vivo(gato.salta({ x: SOFA.x - 1.1, y: 0, z: SOFA.z + 0.75 }, { alto: 0.16, espera: 0.3 })); gato.lava(); C.aparte(() => C.radio([['sputnik', 'Prrr. «Lo estaba calentando. Por si alguien lo pedía.»']])); C.rumbo(rumbo.t = 'Coge el libro.'); cosas.deSputnik.usar.activo = true; await C.coge(cosas.deSputnik); piezas.sillon.uso.activo = true; enMano = true; gato.sigue(true); rumbo(); ayuda();
          await C.toque({ id: 'ranura', en: puntos.devolver, texto: 'Echar el libro', radio: 2.1, tol: 0.5 }); { const g = cosas.deSputnik.grupo, a = piezas.ranura.clone().multiply(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)).setPosition(0, 0, 0.25)), b = V(), q = V(0, 0, 1).transformDirection(piezas.ranura); await deLaMano(g, a, 0.8); b.copy(g.position); S.sonido.golpe({ tipo: 'tela', en: puntos.devolver, fuerza: 0.4 }); await C.anima(0.5, k => { g.position.copy(b).addScaledVector(q, -0.29 * k); }); g.visible = false; S.sonido.golpe({ tipo: 'madera', en: puntos.devolver, fuerza: 0.5 }); } enMano = false; await C.espera(0.6);
          await C.charla([...dice(PRESTA, 'Siete ciclos tarde. Y viene caliente.', { lejos: true }), 0.4, ...dice(PRESTA, 'Me vale. Bajo.', { lejos: true }), () => { piezas.delOtroPolo(2, 3.4); }, 2.2, ...dice(PRESTA, 'Mi lente está fuera, en el mirador. Dentro no me dejan, por lo de la letra pe.')], { mira: false });
        }, { hecho: () => { piezas.delOtroPolo(2); } }).then(() => { rumbo(); ayuda(); }),
      ]);
    }, { hecho: () => { piezas.delOtroPolo(2); gato.sigue(true); }, en: alPuesto });

    // 4 · seis
    const fijas = si => { for (const l of Object.values(H.lentes)) l.usar.activo = !si; }, NOTAS = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    await C.paso('blanco', async () => {
      if (!B.hecho) { rumbo(); ayuda(); } await C.hasta(() => B.hecho); H.suelta(); fijas(true); C.rumbo(rumbo.t = null); C.pistas(null); C.deCamino(null); C.musica(CALIDO); await C.espera(1.6);
      C.aparte(() => C.anima(6, k => { sonda.petalos = 0.34 * k; H.abre = 0.34 * k; })); await C.radio([...dice(COPIA, 'Eso es blanco. Del todo.'), 0.7, ...dice(COMENTA, 'Se ha abierto un pétalo.'), 0.5, ...dice(LEE, 'Dos.'), 0.4, ...dice(COMENTA, 'Los seis.')]);
    }, { hecho: () => { fijas(true); H.abre = sonda.petalos = 0.34; }, en: alPuesto }); quitaMira();

    // 5 · baja por su propia luz
    const P0 = V(puntos.punta.x, puntos.punta.y, puntos.punta.z), foco = S.luzViva({ x: P0.x, y: P0.y, z: P0.z, color: '#fff1de', fuerza: 0, alcance: 6 }), SITIOS = [{ x: -1.7, z: -69.1 }, { x: -3.7, z: -67.4 }, { x: 3.7, z: -67.2 }];
    C.vigila(() => { const p = sonda.raiz.position; foco.x = p.x; foco.y = p.y + 1.5; foco.z = p.z + 0.5; }); const posada = i => { const q = SITIOS[i]; sonda.en({ x: q.x, y: 0, z: q.z, ry: Math.atan2(-q.x, -50 - q.z) }); sonda.petalos = H.abre = 1; foco.fuerza = 0.8; };
    const suyo = () => SITIOS[est.lugar || 0], delante = () => { const q = suyo(), x = q.x > 0 ? 1.0 : 0.9; return { x: q.x + x, y: 0, z: q.z + 1.7, yaw: Math.atan2(x, 1.7) }; };
    await C.paso('encuentro', async () => {
      C.rumbo('Sal al mirador.'); C.pistas([[45, ...dice(COMENTA, 'Fuera. Al otro lado del ventanal.')[1].slice(0, 2)]]); await C.hasta(() => M.zona?.id === 'mirador' && S.capitan.pos.z < -64.6); C.rumbo(null); C.pistas(null);
      const c = S.capitan.pos, libre = () => Math.max(0, SITIOS.findIndex(q => Math.hypot(q.x - c.x, q.z - c.z) > 2.4)), rumboA = q => Math.atan2(-q.x, -50 - q.z), suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); }; est.lugar = libre(); const L = suyo(), P1 = P0; sonda.raiz.userData.choca = false; C.aparte(() => C.mira({ x: P0.x, y: P0.y + 0.6, z: P0.z }, 1.7)); S.campo(12, 2.2); C.aparte(() => C.anima(2.6, k => { foco.fuerza = 9 * k; })); await C.espera(1.5);
      C.aparte(async () => { for (let i = 0; i < 6; i++) { S.sonido.campana({ hz: NOTAS[i], fuerza: 0.09, dura: 4, alcance: 200, en: sonda.raiz.position }); await C.espera(0.38); } }); await C.anima(2.9, k => { sonda.petalos = H.abre = 0.34 + 0.66 * k; }); await C.espera(0.5); S.campo(null, 3.4);
      const via = new THREE.CatmullRomCurve3([P1, V(9.6, 20.4, -124), V(6.0, 14.6, -101), V(1.6, 7.0, -81.5), V(L.x + 0.3, 2.4, L.z - 3.2), V(L.x, 0, L.z)], false, 'centripetal'), y0 = sonda.raiz.rotation.y, gira = a => Math.atan2(Math.sin(a - y0), Math.cos(a - y0)) - Math.PI * 4, g0 = gira(rumboA(L)); let g1 = g0; const des = V(); sonda.figura.sinSombra = true;
      await C.anima(9.5, k => { if (k > 0.55 && !des.w) { des.w = 1; est.lugar = libre(); const q = suyo(); des.set(q.x - L.x, 0, q.z - L.z); g1 = gira(rumboA(q)); } const s = suave(0.55, 0.97, k), p = sonda.raiz.position; via.getPointAt(Math.min(1, k), p); p.addScaledVector(des, s); sonda.raiz.rotation.y = y0 + (g0 + (g1 - g0) * s) * k; sonda.petalos = 1 - 0.2 * Math.max(0, Math.sin(k * 26)) * Math.min(1, (1 - k) * 5); sonda.figura.sinSombra = p.y > 1.6; sonda.figura.suelo = 0; foco.fuerza = 0.8 + 8.2 * (1 - suave(0.1, 0.8, k)); }, k => k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)); sonda.figura.suelo = undefined; sonda.raiz.userData.choca = true; posada(est.lugar); C.guarda(); S.sonido.golpe({ tipo: 'tela', en: sonda.raiz.position, fuerza: 0.5 }); sonda.mirar(puntos.atril.x, 3, puntos.atril.z); await C.espera(0.8);
      if (Math.hypot(c.x - suyo().x, c.z - suyo().z) > 4.4) C.rumbo('Acércate a Lirio.');
      await C.cerca(sonda, 4.6, 2.5); C.rumbo(null); await C.charla([['sonda', 'No te muevas. Estás muy bien ahí, pero haces sombra.'], 1.3, ['sonda', 'Blanca. Templada. Con un poco de todo. Esa no la tengo apuntada.', { gesto: 'duda' }], ['sonda', 'Y tengo mil doscientas seis.'], () => { C.aparte(() => C.vivo(sonda.encara(S.capitan.pos, 1.2))); sonda.mirar(M.camara.position); }, 0.9, ['sonda', 'Soy Lirio. Fui la primera. No sé si lo he dicho.', { gesto: 'saludo' }], ...dice(COMENTA, 'Lo dice hasta cerrada.')], { mira: false });
      // mirarla juntos
      C.rumbo('Ponte al lado de Lirio y mira la luz.'); C.pistas([[30, 'vega', 'La luz sale del atril, atraviesa el ventanal y os pasa por encima.']]); C.aparte(() => C.vivo(sonda.encara({ x: 0, y: 0, z: -50 }, 1.4))); sonda.mirar(0.8, 4, -58); await C.cerca(sonda, 2.1, 2); await C.mirada({ x: 0.6, y: 3.2, z: -57 }, { ang: 0.42, seg: 2.2, lejos: 40, atraves: true }); C.rumbo(null); C.pistas(null);
      await C.charla([['sonda', 'Cerré en el 993. Aquella era la mejor que había visto y no quería gastarla.'], ['sonda', 'Lo malo de cerrar es que tampoco entra la siguiente. Eso no lo había calculado.'], () => { C.aparte(() => C.vivo(sonda.encara(S.capitan.pos, 1.1))); sonda.mirar(M.camara.position); }, 0.4], { mira: false });
      const r = await C.elige('sonda', 'Una ficha empieza por la luz. ¿De qué hora dirías que es esta?', ['De media tarde.', 'De ninguna. Está hecha a mano.', 'No llevo reloj.']); est.hora = r; C.guarda();
      await C.charla([['sonda', ['De media tarde. Claro. Por eso me han dado ganas de abrir.', 'A mano. Eso no lo he puesto nunca en una ficha.', 'Mejor. La hora va en pequeño y casi nadie la lee.'][r]], ['sonda', 'Un momento. La apunto antes de que se enfríe.', { gesto: 'si' }], async () => { for (let i = 0; i < 9; i++) { S.sonido.ruido({ hz: 2600 + (i % 3) * 500, q: 3, dura: 0.07, fuerza: 0.05, en: sonda.cara }); await C.espera(0.16 + (i % 4 === 3 ? 0.22 : 0)); } }]);
      await C.lee({ dibujo: await fichaNueva(C, r), boton: 'Devolvérsela' }); S.sonido.tono({ hz: 880, a: 1760, dura: 0.5, fuerza: 0.04, en: sonda.cara });
      await C.charla([['ada', 'Acaba de entrar una ficha. La primera en treinta y tres ciclos. La he puesto arriba del todo.'], ['sonda', '¿Ya la ha leído? Antes tardaban un ciclo.', { gesto: 'susto' }]]);
    }, { hecho: () => posada(est.lugar || 0), en: { x: 0.2, y: 0, z: -58.4, yaw: 0 } });

    // 6 · lo que lleva dentro
    await C.paso('tapa', async () => {
      await C.cerca(sonda, 2.8, 1.6); await C.charla([['sonda', 'Detrás llevo una tapa. Ahí nunca da la luz, así que no sé qué hay.']]); const c = S.capitan.pos, p = sonda.raiz.position; C.rumbo('Abre la tapa de Lirio.'); await C.vivo(sonda.encara({ x: 2 * p.x - c.x, y: 0, z: 2 * p.z - c.z }, 1.3));
      await C.toque({ id: 'tapa', en: { x: p.x, y: 0.52, z: p.z }, texto: 'Abrir la tapa', radio: 2.1, tol: 0.7 }); C.rumbo(null); S.sonido.golpe({ tipo: 'metal', en: p, fuerza: 0.3, hz: 1.9 }); await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); await C.vivo(sonda.encara(S.capitan.pos, 1.1)); C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; }));
      await C.charla([['sonda', est.hora === 0 ? 'Quien escribió eso también empezaba por la luz. Y acertaste la hora.' : 'Quien escribió eso también empezaba por la luz.'], ['sonda', 'En la tapa pone otra cosa. Que avise si se mueve un faro. Avisé la primera.'], ...dice(COMENTA, 'Eso no lo había dicho.'), ['vega', 'La línea del papel no sigue en ninguna de mis cartas. La guardo con las demás.']]);
    }, { en: delante });

    // 7 · un pétalo
    await C.paso('petalo', async () => {
      await C.cerca(sonda, 3, 1.6); const p = sonda.raiz.position, c = S.capitan.pos, d = V(c.x - p.x, 0, c.z - p.z).normalize(), g = cosas.recuerdo.grupo, l = Math.hypot(p.x - d.z, p.z + d.x + 68.6) < Math.hypot(p.x + d.z, p.z - d.x + 68.6) ? 1 : -1; g.position.set(p.x - d.z * 0.95 * l + d.x * 0.2, 0, p.z + d.x * 0.95 * l + d.z * 0.2);
      const lz = cosas.luces, a = g.position.clone(); lz.malla.position.set(a.x, 0.012, a.z); lz.malla.rotation.y = Math.atan2(d.x, d.z) - 0.55 * l; let en = false; g.visible = true;
      const cae = C.anima(4.6, k => { const q = Math.pow(1 - k, 0.8), f = k * 13; g.position.set(a.x + Math.sin(f) * 0.55 * q - 0.3 * q, 3.4 * q * q + 0.35 * q * Math.abs(Math.cos(f)), a.z + Math.cos(f * 0.7) * 0.3 * q); g.rotation.set(Math.sin(f + 0.8) * 1.0 * q, Math.atan2(d.x, d.z) + (1 - k) * 7, Math.cos(f) * 1.1 * q); }, k => k); C.aparte(async () => { await cae; en = true; S.sonido.campana({ hz: 1568, dura: 1.6, fuerza: 0.06, en: a }); await C.anima(1.4, k => { lz.k = k; }); });
      await C.charla([['sonda', 'Se me ha soltado uno al abrir. Debajo había otro.', { mira: g }], () => C.hasta(() => en), 0.7]); C.rumbo('Coge el pétalo. Está en la nieve.'); C.pistas([[30, 'sputnik', 'Mrrp. «Delante de sus pies. Bueno, de sus patas. Las tres.»']]); await C.coge(cosas.recuerdo); C.recuerdo(); C.rumbo(null); C.pistas(null); C.aparte(() => C.anima(0.9, k => { lz.k = 1 - k; }));
      await C.charla([['sonda', 'Cerrada se oye poco. Pero a esta hora llegan tres notas. Preguntaban algo, y contesté.'], ['sputnik', 'Mrrp. «¿Quién preguntaba?»'], ['sonda', 'No lo apunté. Solo apunté la luz.', { gesto: 'no' }], ['sonda', 'Aquí la luz es buena. Me quedo. Pero abierta.', { gesto: 'si' }]]);
    }, { en: delante });
    fijas(false); sonda.mirar(null); C.rumbo('Vuelve a la Libélula cuando quieras.');
    if (!dichas.adios) C.deCamino([{ cerca: { x: 4.8, z: -57 }, radio: 5, di: async () => { dichas.adios = 1; C.guarda(); await C.radio([...dice(ORDENA, 'Vuelve con el siguiente. O sin libro, y te leemos uno.'), ['sputnik', 'Miau. «Me quedan dos. No los he visto.»']]); } }]);
  },
  /** Cuando se vuelve de visita. */
  visita(C) {
    const D = ['Luz: de leer. Lo he comprobado. Se lee.', 'Hoy ha sido verde por abajo. Alguien habrá hecho una pregunta.', 'Mil doscientas nueve. He apuntado la de tu linterna. Blanca, de pilas.', 'La de rosa ha terminado el capítulo. Dice que el siguiente es mejor.', 'Fui la primera. Hoy sí sé que ya lo he dicho.'];
    C.usa({ id: 'lirio', en: C.sonda, texto: 'Hablar con Lirio', radio: 2.3, tol: 0.5, hacer: (_, n) => C.charla([['sonda', D[n % D.length], { gesto: n % 2 ? 'si' : 'saludo' }]]) });
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['ada', 'Ha llegado el recibo: «Devuelto en mano. Sin esquinas dobladas.» Voy a enmarcarlo.', { gesto: 'salto' }],
      ['pulcro', '¡Bip! ¡Seis colores en el suelo! ¡He fregado tres y siguen ahí! ¡Es luz! ¡Qué limpia!'],
      ['vega', 'Una estrella blanca lleva las seis dentro. Hoy me ha dado por mirarlas de una en una.'],
      ['sputnik', 'Prrr. «El tomo uno no aparece. Yo lo buscaría en marzo.»'],
    ]);
  },
};

/** La ficha que manda Lirio después de treinta y tres ciclos: con su letra, que pone lunas en las íes. */
async function fichaNueva(C, hora) {
  const { escribe } = await C.vivo(import('../sitios/umbra/mano.js')), W = 560, A = 372, e = Math.min(2, window.devicePixelRatio || 1), c = document.createElement('canvas'); c.width = W * e; c.height = A * e; c.style.width = W + 'px'; const g = c.getContext('2d'); g.scale(e, e);
  const lineas = [['Luz: blanca y templada. De seis.', 25], [['Hora: media tarde.', 'Hora: ninguna. Hecha a mano.', 'Hora: sin reloj.'][hora], 25], ['Además: hielo, libros y un gato.', 25], ['Precioso.', 25]], tinta = 'rgba(74,58,150,.94)'; g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, W, A); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(130,108,72,.10)' : 'rgba(255,253,246,.35)'; g.fillRect(r() * W, r() * A, 1 + r() * 3, 0.8); }
  g.fillStyle = '#d9cdb4'; g.beginPath(); g.arc(W / 2, 22, 7, 0, 7); g.fill(); g.strokeStyle = 'rgba(177,92,120,.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(26, 84); g.lineTo(W - 26, 84); g.moveTo(26, 87); g.lineTo(W - 26, 87); g.stroke(); g.strokeStyle = 'rgba(90,110,170,.28)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(26, 137 + i * 48); g.lineTo(W - 26, 137 + i * 48); g.stroke(); }
  escribe(g, 'Gélida, ciclo 1026', 30, 72, 27, { tinta, lunas: true, tiembla: 0.16, grueso: 0.075 }); escribe(g, 'ficha 1207', W - 30, 70, 17, { tinta, lunas: true, tiembla: 0.16, alinea: 'right' }); lineas.forEach(([t, q], i) => escribe(g, t, 34, 133 + i * 48, q, { tinta, lunas: true, tiembla: 0.16, grueso: 0.075, sem: 3 + i })); escribe(g, 'Lirio (la primera)', W - 32, 344, 20, { tinta, lunas: true, tiembla: 0.16, alinea: 'right' });
  c.setAttribute('aria-label', `Ficha 1207. Gélida, ciclo 1026. ${lineas.map(l => l[0]).join(' ')} Lirio, la primera.`); return c;
}
