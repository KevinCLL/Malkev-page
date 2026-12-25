// La terminal antes y después de dibujar sus marcos: dos lienzos al lado, con las órdenes que se le den.   node t-signos.mjs <foto> [órdenes separadas por comas] [tema]
import { abrir, S } from './sesion.mjs'; const [,, foto, o = '', tema = ''] = process.argv;
const s = await abrir({ raiz: S, pagina: `letras/terminal.html?o=${encodeURIComponent(o)}&tema=${tema}`, w: 2054, h: 640 }); await s.foto(foto); console.log(foto, 'errores', s.errores.length, s.errores.slice(0, 3)); await s.cerrar();
