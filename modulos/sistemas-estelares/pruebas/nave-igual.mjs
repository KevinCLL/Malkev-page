// node nave-igual.mjs: ¿son los destinos el mismo sistema con los mundos exóticos registrados (como en la nave) y sin ellos?
import { createHash } from 'node:crypto';
const { systemSpec } = await import('./modulos/sistemas-estelares/generador.js'); const { DESTINOS } = await import('./modulos/sistemas-estelares/destinos.js');
const P = await import('./modulos/planetas-procedurales/planetas.js'), X = await import('./modulos/mundos-exoticos/mundos-exoticos.js');
const resumen = (s) => ({ sis: `${s.nombre} ${s.totalLunas} lunas civ${s.civilizacion.nivelMax}`, pl: s.planetas.map((p) => `${p.id} ${p.nombre}: ${p.meta.descripcionTipo ?? p.tipoNombre} L${p.lunas} civ${p.civilizacion?.nivel ?? '-'}${p.multiple ? ' [' + p.multiple.miembros.map((m) => m.nombre + ':' + m.tipo) + ']' : ''}`) });
const semillas = DESTINOS.map((d) => d.semilla), otras = ['kepler', 'solaris', 'arrakis', 'trantor', 'hyperion', 'camelot', 'orion', 'vega'];
const antes = new Map([...semillas, ...otras].map((s) => [s, resumen(systemSpec(s))]));
P.registerPlanetTypes(X.REGISTRO_EXOTICOS);
for (const s of [...semillas, ...otras]) { const a = antes.get(s), b = resumen(systemSpec(s)), dif = b.pl.filter((x, i) => x !== a.pl[i]);
  console.log(s.padEnd(12), a.sis === b.sis ? '' : `${a.sis} -> ${b.sis}`, dif.length ? `cambian ${dif.length} de ${b.pl.length}: ${dif.slice(0, 3).join(' · ')}` : 'igual'); }
