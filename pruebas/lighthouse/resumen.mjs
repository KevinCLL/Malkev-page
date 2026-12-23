// Escribe en el resumen del CI (o en la consola) las medidas de la pasada mediana de Lighthouse.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const manifiesto = new URL('../informe-lighthouse/manifest.json', import.meta.url);
if (!existsSync(manifiesto)) {
  console.log('Lighthouse no ha dejado ningún informe.');
  process.exit(0);
}
const mediana = JSON.parse(readFileSync(manifiesto, 'utf8')).find((r) => r.isRepresentativeRun);
const { audits, categories } = JSON.parse(readFileSync(mediana.jsonPath, 'utf8'));

const nota = (id) => `${Math.round(categories[id].score * 100)} de 100`;
const segundos = (id) => `${(audits[id].numericValue / 1000).toFixed(1).replace('.', ',')} s`;
const pesos = audits['resource-summary'].details.items;
const peso = (tipo) => `${Math.round((pesos.find((r) => r.resourceType === tipo)?.transferSize ?? 0) / 1024)} KB`;

const filas = [
  ['Rendimiento', nota('performance')],
  ['Accesibilidad', nota('accessibility')],
  ['Buenas prácticas', nota('best-practices')],
  ['SEO', nota('seo')],
  ['Aparece lo principal (LCP)', segundos('largest-contentful-paint')],
  ['Saltos al cargar (CLS)', audits['cumulative-layout-shift'].numericValue.toFixed(3).replace('.', ',')],
  ['Bloqueo de la página (TBT)', `${Math.round(audits['total-blocking-time'].numericValue)} ms`],
  ['Peso total', `${peso('total')} (letras ${peso('font')}, JavaScript ${peso('script')}, imágenes ${peso('image')})`],
];
const tabla = ['### Portada en un móvil con 4G lento', '', '| Medida | Mediana de 3 |', '| --- | --- |', ...filas.map((f) => `| ${f.join(' | ')} |`), ''].join('\n');

console.log(tabla);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, tabla);
