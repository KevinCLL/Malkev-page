// El navegador de las pruebas: el Chromium de esta máquina, pintando por software; en Windows, el Chrome instalado con el Direct3D que no necesita
// tarjeta gráfica. Usa el Playwright del proyecto si lo hay y, si no, el que viene con la máquina.
export const { chromium } = await import('playwright').catch(() => import('/opt/node-tools/node_modules/playwright/index.mjs'));
export const WINDOWS = process.platform === 'win32';
// `ventana`: con ventana de verdad y el HTML pintado con la tarjeta, que es como lo hace el Chrome de quien visita. En Linux, bajo xvfb-run.
export async function abrir({ ventana = false } = {}) {
  const args = [...(WINDOWS ? ['--use-angle=d3d11-warp'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink']), '--ignore-gpu-blocklist', ...(ventana ? ['--enable-gpu-rasterization'] : [])];
  for (const channel of WINDOWS ? ['chrome', 'msedge', undefined] : [undefined]) try { return await chromium.launch({ channel, args, headless: !ventana }); } catch (e) { if (!channel) throw e; }
}
