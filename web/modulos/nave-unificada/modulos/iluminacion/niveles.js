// niveles.js · niveles de calidad del módulo de iluminación.
// Son los mismos cuatro del modo rendimiento (modulos/rendimiento: bajo, medio, alto, ultra)
// y aceptan también los tres de la capa unificada (M.calidad(): baja, media, alta).

export const NIVELES = ['bajo', 'medio', 'alto', 'ultra'];

const ALIAS = {
  bajo: 0, baja: 0, low: 0, minimo: 0, mínimo: 0,
  medio: 1, media: 1, medium: 1,
  alto: 2, alta: 2, high: 2,
  ultra: 3, max: 3, maximo: 3, máximo: 3,
};

/**
 * Convierte cualquier forma de nivel en un índice 0..3.
 * Acepta número, nombre ('alto', 'media'…), o el objeto de ajustes del modo rendimiento ({ nombre: 'alto' }).
 */
export function nivel(t, porDefecto = 2) {
  if (typeof t === 'number' && Number.isFinite(t)) return Math.max(0, Math.min(3, Math.round(t)));
  if (t && typeof t === 'object') return nivel(t.nombre ?? t.preset ?? t.calidad, porDefecto);
  const k = String(t ?? '').toLowerCase().trim();
  return k in ALIAS ? ALIAS[k] : porDefecto;
}

export const nombreNivel = t => NIVELES[nivel(t)];

/**
 * Qué se activa en cada nivel. El pipeline y el motor de luz leen de aquí;
 * se pueden sobrescribir rasgos sueltos con pipeline.set({ ... }).
 *
 *  hdr            pinta en HDR y aplica bloom y gradación de color propios (si no, sale con el ACES del renderer)
 *  sombras        sombras suaves de las luces de techo; lucesSombra = cuántas a la vez; muestrasSombra = filtro PCSS
 *  sombraSol      [ancho, alto] del mapa del sol (null: el sol entra recortado por las ventanas, sin sombra de muebles)
 *  sondasReflejo  fotos de cada sala para los reflejos; carasPorFrame = ritmo al hacerlas
 *  reflejoPlano   escala del reflejo del suelo (0 = sólo fotos)
 *  ao             oclusión ambiental GTAO; gbuffer = resolución de la profundidad previa
 *  bordes         alisado final de los filos brillantes (FXAA sobre la imagen terminada)
 *  volumetricos   'no' | 'simple' (halos analíticos) | 'completo' (haces con visibilidad y sombra); pasosVolumen
 */
export const RASGOS = [
  { // 0 · bajo: móviles y gráficas integradas antiguas
    hdr: false, bloom: false, ao: false, ssr: false, reflejoPlano: 0, sondasReflejo: false, carasPorFrame: 1,
    sombras: false, lucesSombra: 0, tamSombra: 512, muestrasSombra: 6, sombraSol: null,
    volumetricos: 'no', pasosVolumen: 0, resTextura: 256, grano: false, aberracion: false, gbuffer: 0.5, msaa: 0,
    brilloHDR: 1, msHorneado: 2,
  },
  { // 1 · medio: sin postproceso, pero con rebote, fotos de reflejo y una sombra suave
    hdr: false, bloom: false, ao: false, ssr: false, reflejoPlano: 0, sondasReflejo: true, carasPorFrame: 1,
    sombras: true, lucesSombra: 1, tamSombra: 1024, muestrasSombra: 10, sombraSol: null,
    volumetricos: 'no', pasosVolumen: 0, resTextura: 512, grano: false, aberracion: false, gbuffer: 0.5, msaa: 0,
    brilloHDR: 1, msHorneado: 3,
  },
  { // 2 · alto
    hdr: true, bloom: true, ao: true, ssr: false, reflejoPlano: 0.5, sondasReflejo: true, carasPorFrame: 1,
    sombras: true, lucesSombra: 2, tamSombra: 1024, muestrasSombra: 14, sombraSol: [2048, 768],
    volumetricos: 'completo', pasosVolumen: 20, resTextura: 1024, grano: true, aberracion: false, bordes: true, gbuffer: 0.5, msaa: 4,
    brilloHDR: 2.2, msHorneado: 4,
  },
  { // 3 · ultra
    hdr: true, bloom: true, ao: true, ssr: true, reflejoPlano: 0.75, sondasReflejo: true, carasPorFrame: 2,
    sombras: true, lucesSombra: 4, tamSombra: 1536, muestrasSombra: 22, sombraSol: [4096, 1536],
    volumetricos: 'completo', pasosVolumen: 36, resTextura: 2048, grano: true, aberracion: true, bordes: true, gbuffer: 0.5, msaa: 4,
    brilloHDR: 2.2, msHorneado: 5,
  },
];

export const rasgos = t => ({ ...RASGOS[nivel(t)] });
