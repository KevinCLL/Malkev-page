// node dev/atributos.mjs [tipos|todos] [semillas] [niveles] : atributos de geometría que Direct3D no sabe leer tal cual, sin navegador.
// Los enteros sin normalizar que el sombreador lee como decimales le hacen compilar otro sombreador de vértices la primera vez que dibuja la malla (26-40 ms cada una, medido por el
// hilo de la cartografía en Windows); los de tres bytes o tres medios los convierte la página en cada subida. Lo que vale: Float32Array o, normalizados, de dos o de cuatro.
import { generatePlanet, EXOTIC_TYPES } from '../mundos-exoticos.js';
const [tipos = 'todos', semillas = 'a1,b2,c3,d4,e5,f6', niveles = 'alta,media,baja'] = process.argv.slice(2), malos = new Map(); let n = 0;
for (const tipo of tipos === 'todos' ? Object.keys(EXOTIC_TYPES) : tipos.split(',')) for (const s of semillas.split(',')) for (const detail of niveles.split(',')) {
  const m = generatePlanet(s, { tipo, detail, civilizacion: 4 }); m.gravedad?.mostrar?.(true); n++;
  m.group.traverse((o) => { for (const [k, a] of Object.entries({ ...o.geometry?.attributes, ...(o.instanceMatrix && { instanceMatrix: o.instanceMatrix }), ...(o.instanceColor && { instanceColor: o.instanceColor }) })) { const d = a.array || a.data?.array; if (d instanceof Float32Array || (a.normalized && a.itemSize !== 3 && d.BYTES_PER_ELEMENT < 4)) continue; malos.set(`${tipo}/${o.name || o.type} · ${k} · ${d.constructor.name} ×${a.itemSize}${a.normalized ? ' normalizado' : ''}`, 1); } });
  m.dispose();
}
for (const k of malos.keys()) console.log(k);
console.log(`${n} mundos mirados · ${malos.size} atributos que cambiar`); process.exit(malos.size ? 1 : 0);
