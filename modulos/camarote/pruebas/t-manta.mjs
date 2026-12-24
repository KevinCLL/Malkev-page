import { abrir } from './sesion.mjs';
const s = await abrir({ pagina: 'completa.html?calidad=media' }); const { p, foto } = s; const ev = (f) => p.evaluate(f), av = (seg, dib = false) => ev(`paso(${Math.round(seg * 60)}, 1/60, ${dib})`);
const m = () => ev('(()=>{const m=C._interno.manta,r=m.reposo;let d=0,z=-9,y=9;for(let i=0;i<m.N*3;i+=3){d=Math.max(d,Math.hypot(m.p[i]-r[i],m.p[i+1]-r[i+1],m.p[i+2]-r[i+2]));z=Math.max(z,m.p[i+2]);y=Math.min(y,m.p[i+1])}return {sep:+d.toFixed(4),z:+z.toFixed(3),y:+y.toFixed(3),dormida:m.dormida}})()');
await ev('ver(1.5,1.5,-0.2,0.2,0.4,-2.6)'); await av(0.02, true); await foto('m0'); console.log('inicio', await m()); await av(6); console.log('6 s', await m());
await ev('C.interact("manta")'); await av(0.35, true); await foto('m1'); console.log('sacudida', await m()); await av(0.9, true); await foto('m2'); await av(6); console.log('+7 s', await m()); await av(0.02, true); await foto('m3');
for (let i = 0; i < 8; i++) { await ev('C.interact("manta")'); await av(0.7); } console.log('8 seguidas', await m()); await av(9); console.log('+9 s', await m()); await av(0.02, true); await foto('m4');
await ev('C.interact("cama")'); await av(4.5); console.log('acostado', await m()); await ev('C.liberar()'); await av(10); console.log('tras levantarse', await m()); await av(0.02, true); await foto('m5');
console.log(s.errores); await s.cerrar();
