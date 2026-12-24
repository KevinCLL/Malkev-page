// Cómo se abre el navegador de pruebas: en Linux dibuja por software (PARALELO=1: compila los sombreadores en segundo plano, como en Windows; sin eso `isReady()` dice siempre que sí); en Windows es el Chrome de la máquina con Direct3D (ANGLE=d3d11-warp si no hay tarjeta gráfica)
module.exports = process.platform === 'win32'
  ? { channel: 'chrome', args: ['--ignore-gpu-blocklist', `--use-angle=${process.env.ANGLE || 'd3d11'}`] }
  : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.env.PARALELO ? ['--enable-angle-features=enableParallelCompileAndLink'] : [])] };
