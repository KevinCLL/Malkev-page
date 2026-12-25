//# allFunctionsCalledOnLoad
// Nombres de Malkevnia para los generadores. El porqué de cada regla está en lore/07-nombres.md.
// Módulo ES sin dependencias: se copia al lado del generador que lo use.
//
// `rng` es el de los módulos: una función que además tiene .int(a, b), .pick(lista) y .chance(p).
//   makeWord(rng, min, max)        «Nimbero». Misma firma que la de planetas.js, vale de sustituta.
//   nombrePlaneta(rng, epitetos)   «Palvo Menor», «Orendor IV», «Narmel del Alba»
//   nombreLuna(rng)                «Crovo»
//   nombreSistema(rng)             «Beta Lianeda», «Faro de Orendor»
//   pueblo(rng, raiz)              «los nimberíes»
//   sector(rng)                    «Palvo-7»
//   designacion(rng, clase)        «MKV-4821c», «MKX-1077b», «MKV-S 5120»
//   nombreValido(nombre)           true si un nombre propio respeta las reglas
//
// Para cambiar de nombres sin cambiar los planetas de cada semilla, dale un rng aparte y deja la llamada vieja
// donde está, para que consuma lo mismo:  makePlanetName(rng); const nombre = nombrePlaneta(makeRng(seed, 'nombre'));

const VOCAL = [...'aaaaeeeiiooou'], DIPTONGO = ['ia', 'ia', 'io', 'ei', 'au', 'ae'];
const SUAVE = [...'llllrrrrnnnmmddddttvvvszzbfpk'];
const ABRE = ['br', 'dr', 'tr', 'gr', 'gl', 'fl', 'cr'];
const UNE = ['nd', 'nd', 'rn', 'rv', 'lv', 'ld', 'rd', 'st', 'nt', 'rt', 'sm', 'rm', 'lm', 'mb', 'nv', 'dr', 'br', 'tr', 'x'];
const FINAL = ['', '', '', '', '', '', '', 'n', 'n', 'r', 'r', 's', 'l', 'l'];
const TILDE = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };
const RESERVA = ['Zorela', 'Navela', 'Tornal', 'Ondira', 'Mirolda', 'Sovela', 'Darnel', 'Ruvena'];

/** Cuatro primeras letras de los mundos de la Hoja Conocida: ningún nombre generado empieza así. */
export const RESERVADAS = 'malk izar thal nixa aure bras geli umbr verd carm ceni lume opal duna lira anfi albo veli viol resc cand fond abis cali vigi apsi briz corc fich nive esca crit pifi pabi'.split(' ');

// Trozos que no puede llevar un nombre, escritos como suenan: sin haches, b por v, s por z y ce/ci, k por c y qu, j por ge/gi.
const TROZOS = (
  'put mierd kag kak kul koj kono kona koni jod foll foia poll poia choch chup chumi chich pij pich pito nabo rabo teta teto tetu tetam ojet anal anus sex porn orgas orgi semen esperm pene penis falo bulb klitor peson berga fursi sorr perr guarr marran serd gorrin puerk kochin pedo peda peder meada mead meon mear pipi moko bomit nause diarr pustul sarna sobak baban gargaj eskup letrin orin bragas ladill piojo garrapat kukarach ratas gusan asko nalg kapad kastr bukak mastur korr kornu retret basur '
  + 'idiot imbesil tonto tonta bobo boba subnor retras mongol tarad mamon mamad mamel mamell kabro kapull marik jilip gilip negr sudak moro jitan gitan panchi charneg polak gabach estup kretin bastard bruja paleto kateto feo fea gorda gordo enano enana koger golf goli burr borrik asno besti dement '
  + 'merd kollon fotr fotu fotim titol tita pix figa faba parrus kard bagas meuk marfant gosa truj pork tanok babau totxo xona xoxo xup xarneg xin mamella mugr natja natges kabron ruka sapastr kaka pudent lladr brut putx fetor femer sodom '
  + 'fuk faku kunt bibrad kok nig fag rape slut krap puss dumb boob biatch '
  + 'muert mort matan matar matad sangr asesin suisid suiki kadab tumb funer kanser kanker sida ebola kobid pest plaga kolera lepr tumor abort abus akos agoni gerr bomba terror tortur odi esklab koka eroin porr farlop opio drog nasi arian itler gestap fasis frank gulag stalin satan diabl demon malar tifus rabi luto ataud mori pena krimen karsel lapid trombo emboli'
).trim().split(/\s+/);

// Palabras corrientes que no le harían un favor a un planeta.
const VETADOS = new Set((
  'liada liado liadas liados trola trolas trole troles lerda lerdas lerdo lerdos flato flatos fetal fetos fetus fetar ebria ebrias ebrio ebrios doler dolor letal fatal temer temor temen temes temido necia necias necio malas malos males rapar rapan rapas rapen robar roban robas robes robos ladra ladran ladras ladre ladro ladrado '
  + 'padre padres madre madres mozos mozas podre vicio vicios vicia vician viciar viril viral virus senes venal vendo vende venden vender vendes miasma miasmas mofar mofan mofen mofes miada miadas miado miados miara miare miaron dandi dandis lamer lamen lames lamerte pelma pelmas peludo sucia sucias sucio sucios sudan sudas sudor zafia zafias zafio zombi zombis '
  + 'trapo trapos venas vilos viles tedio tedios gripe gripes gripal fobia fobias lipoma edema enema glioma gliosa asmas asmar paria parias mafia mafias mulato kurda kurdo zamba zambas zambo zambos india indias indio indios indiana indiano romana romano rumano siria sirias sirio tibia toser tosen tosan toces biliar miope mentir sorda sordo taxis motel trauma traumas traumada sobra sobras sobar soban larva larvas larval '
  + 'nabal nabas tarta tortada revenda restara minio minar bidete lavabo velorio fosas fosan diana dianas marido maridos novia novias novio novios suegra lavar lavan lavado lavada tomba tombal venoma dropo favela fanta sapos sapor resal banda bando ostia ostias copia copias gratis porte postal dental dentar dentado dardo bedel erial arial tasador sudario penal'
).split(' '));

const llano = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const oido = (s) => llano(s).replace(/ch/g, '1').replace(/[^a-z1]|h/g, '').replace(/1/g, 'ch')
  .replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])|z/g, 's').replace(/c(?!h)/g, 'k').replace(/g(?=[ei])/g, 'j').replace(/gu(?=[ei])/g, 'g')
  .replace(/v/g, 'b').replace(/y/g, 'i').replace(/([^lr])\1+/g, '$1');
const RESERVADAS_OIDAS = RESERVADAS.map(oido);
const ENLACE = new Set('de del la el los las alfa beta gamma delta epsilon zeta eta theta iota kappa lambda sigma tau omicron faro velo'.split(' '));
const ROMANO = /^[ivx]+$/;
const TARTAMUDEO = /([^aeiou])[aeiou]+\1/;
// Grupos que no se dicen a la primera en español.
const RARO = /[^c]h|y(?![aeiou])|[aeiou]{3}|([^lr])\1|[^aeiou]{2}[^aeioulr]|[^aeiou]{2}$|[^aeiounrslzdx]$|^[^aeiou](?=[^aeiou])(?!(?<=[bcdfgkpt])[lr]|(?<=c)h|(?<=l)l)/;

export function nombreValido(nombre) {
  if (!nombre || /[çwü]/i.test(nombre)) return false;
  const piezas = llano(nombre).split(/[ -]/).filter((p) => p && !ENLACE.has(p) && !ROMANO.test(p) && !/^\d+$/.test(p));
  if (!piezas.length || (piezas.join('').match(/[kx]/g) || []).length > 1) return false;
  return piezas.every((p) => {
    const o = oido(p);
    return p !== 'nix' && !RESERVADAS_OIDAS.some((r) => o.startsWith(r)) && !VETADOS.has(p) && !RARO.test(p) && !TROZOS.some((t) => o.includes(t));
  });
}

export function makeWord(rng, minSyl = 2, maxSyl = 3) {
  for (let intento = 0; intento < 40; intento++) {
    const n = rng.int(minSyl, maxSyl), grupo = rng.int(0, n + 1), dip = rng.int(0, n * 2), s = [];
    for (let i = 0; i < n; i++) {
      const vocalica = i === 0 && rng.chance(0.15);
      s.push((vocalica ? '' : rng.pick(i === grupo ? (i ? UNE : ABRE) : SUAVE)) + rng.pick(i === dip && !vocalica ? DIPTONGO : VOCAL));
    }
    if (n > 2 && rng.chance(0.15)) s[n - 3] = s[n - 3].replace(/[aeo]|[iu]$/, (v) => TILDE[v]);
    const w = (s.join('') + rng.pick(FINAL)).replace(/z(?=[eiéí])/g, 'c');
    if (w.length > 9 || w.length < (maxSyl > 1 ? 5 : 2)) continue;
    if (TARTAMUDEO.test(llano(w)) || /(au|ei|ae)[nrsl]?$|u$|itis$|osis$|emia$/.test(llano(w))) continue;   // ni tartamudeos, ni finales en «-au» o en «-u», ni nombres de enfermedad
    if (nombreValido(w)) return w.charAt(0).toUpperCase() + w.slice(1);
  }
  return rng.pick(RESERVA);
}

const SUFIJOS = [' Mayor', ' Menor', ' Prima', ' Austral', ' Boreal', ' del Alba', ' de los Vientos', ' Silente', ' del Confín'];
const ROMANOS = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'IX'];

/** Cinco de cada diez, la palabra sola; tres, con apellido; dos, con número. Los epítetos del tipo de mundo son opcionales. */
export function nombrePlaneta(rng, epitetos) {
  const base = makeWord(rng, 2, 3), d = rng.int(1, 10);
  if (d <= 5) return base;
  if (d <= 7) return `${base} ${rng.pick(ROMANOS)}`;
  return epitetos?.length && rng.chance(0.6) ? `${base} ${rng.pick(epitetos)}` : base + rng.pick(SUFIJOS);
}

export const nombreLuna = (rng) => makeWord(rng, 2, 2);
export const sector = (rng) => `${makeWord(rng, 2, 2)}-${rng.int(1, 40)}`;

const GRIEGO = ['Alfa', 'Beta', 'Gamma', 'Delta', 'Épsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa', 'Lambda', 'Sigma', 'Tau', 'Ómicron'];
export function nombreSistema(rng) {
  const base = makeWord(rng, 2, 3), d = rng.int(1, 10);
  if (d <= 6) return base;
  if (d <= 8) return `${rng.pick(GRIEGO)} ${base}`;
  return rng.chance(0.5) ? `${base} ${rng.pick(['Mayor', 'Menor', 'Austral', 'Boreal'])}` : `${rng.pick(['Faro', 'Velo'])} de ${base}`;
}

const GENTILICIO = ['íes', 'enses', 'anos', 'itas', 'eos'];
/** «Nimbero» → «los nimberíes», «los nimberenses»… El singular quita la «s» final y, en «-íes», también la «e»: «nimberí». */
export function pueblo(rng, raiz = makeWord(rng, 2, 2)) {
  const base = llano(raiz.split(/[ -]/)[0]).replace(/[aeiou]+$/, '');
  for (let n = GENTILICIO.length, i = rng.int(1, n), fin = i + n; i < fin; i++) {   // uno al azar y, si no encaja, el siguiente
    const suf = GENTILICIO[i % n], suave = /^[eií]/.test(suf);
    const p = (suave ? base.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/z$/, 'c') : base) + suf;
    if (!TARTAMUDEO.test(llano(p).slice(0, -1)) && !TROZOS.some((t) => oido(p).includes(t))) return `los ${p}`;   // sin la «s» final, para no descartar «-enses»
  }
  return `la gente de ${raiz}`;
}

/** Empieza en el 1000, porque del 0 al 99 vive la Hoja Conocida. clase: 'planeta', 'exotico' o 'sistema'. */
export function designacion(rng, clase = 'planeta') {
  const n = rng.int(1000, 9999);
  return clase === 'sistema' ? `MKV-S ${n}` : `${clase === 'exotico' ? 'MKX' : 'MKV'}-${n}${rng.pick([...'bcdef'])}`;
}
