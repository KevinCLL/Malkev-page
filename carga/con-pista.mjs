// Los ficheros que al cargar usan más de la mitad de lo que traen, con «//# allFunctionsCalledOnLoad» en la primera línea: Chrome compila cada función
// la primera vez que se llama, con la página esperando, y así las compila todas en otro hilo según recibe el fichero. Los elige `uso.mjs`.
//
//   node carga/con-pista.mjs <nave> <capa que se le pone encima, o -> <carpeta de salida>
import fs from 'node:fs';
import path from 'node:path';

export const CON_PISTA = {
  '.': 'integracion',
  'modulos/bitacora': 'bitacora',
  'modulos/camarote': 'camarote montaje',
  'modulos/civilizaciones': 'civilizaciones',
  'modulos/cuerpo-fps': 'cuerpo-fps montaje vestidor',
  'modulos/iluminacion': 'comun guardado iluminacion luces montaje motor nave pantalla parches plano postproceso reflejos sombras volumetricos',
  'modulos/kallax-3d': 'kallax-3d',
  'modulos/libreria-3d': 'libreria-3d montaje',
  'modulos/logros': 'logros-malkevnia maqueta montaje vitrina',
  'modulos/mapa-nave': 'mapa-nave',
  'modulos/orbitas': 'almanaque cuerpos holograma kepler mapa montaje secular',
  'modulos/paseo-espacial': 'astronauta esclusa guante',
  'modulos/planetas-procedurales': 'nombres planetas',
  'modulos/recreativas': 'decorado ensayo piezas sala-recreativa',
  'modulos/rendimiento': 'rendimiento',
  'modulos/sala-cine': 'filmoteca sala-cine',
  'modulos/sala-maquinas': 'acabados comun detalle distribucion fluidos interfaz luces maquinaria montaje paneles pantallas reactor sala-maquinas simulacion',
  'modulos/sistemas-estelares': 'montaje',
  'modulos/tripulacion/modelos': 'gato hologramas robots',
  'modulos/tripulacion': 'montaje',
  'unificada': 'adelanto arranque audio capa compas diagnostico enlaces estreno formas grabadora horno hud lienzos listos muestras paneles pausa retoques sano trazos visibilidad',
};

const [, , nave, capa, salida] = process.argv;
if (salida) {
  fs.rmSync(salida, { recursive: true, force: true });
  if (capa !== '-') fs.cpSync(capa, salida, { recursive: true });
  const RUTA = 'three/addons/geometries/RoundedBoxGeometry.js', nuestra = path.join(salida, 'unificada/formas.js');
  // la caja de cantos redondos de Three se cambia en el mapa de módulos por la de unificada/formas.js, si la capa la trae
  if (fs.existsSync(nuestra)) {
    let h = fs.readFileSync(path.join(nave, 'index.html'), 'utf8');
    h = h.replace('"three/addons/":', `"${RUTA}":"./unificada/formas.js","three/addons/":`).replace(/<link rel="modulepreload" href="[^"]*geometries\/RoundedBoxGeometry\.js">/, '<link rel="modulepreload" href="unificada/formas.js">');
    fs.writeFileSync(path.join(salida, 'index.html'), h);
  }
  let n = 0;
  if (process.argv[5] !== 'sin') for (const [d, l] of Object.entries(CON_PISTA)) for (const f of l.split(' ')) {
    const r = path.join(d, f + '.js'), de = [path.join(salida, r), path.join(nave, r)].find((x) => fs.existsSync(x)); if (!de) { console.log('no está', r); continue; }
    const t = fs.readFileSync(de, 'utf8'); fs.mkdirSync(path.dirname(path.join(salida, r)), { recursive: true }); fs.writeFileSync(path.join(salida, r), '//# allFunctionsCalledOnLoad\n' + t); n++;
  }
  console.log(`${salida}: ${n} ficheros con la pista`);
}
