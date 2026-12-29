// arregla-ojo.cjs ENTRADA SALIDA : el cristal del catalejo, con las cuatro muestras en un bucle de verdad. La imagen es la misma; en Windows compila cuatro veces antes
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8'); const pon = (a, b) => { if (s.split(a).length !== 2) throw new Error('no casa: ' + a.slice(0, 70)); s = s.replace(a, () => b); };
const entre = (a, z, b) => { const i = s.indexOf(a), j = s.indexOf(z, i); if (i < 0 || j < 0 || s.indexOf(a, i + 1) >= 0) throw new Error('no casa: ' + a.slice(0, 70)); s = s.slice(0, i) + b + s.slice(j + z.length); };
entre('// k: cuántas veces mayor que un píxel de verdad es px.', 'vec3 U = vec3(T0.r, T1.r, T2.r), D = clamp(fwidth(U)*k, vec3(1e-5), vec3(3.));', `// Se hace en dos partes: lanza() mira en la tabla y mide con fwidth cuánto cambia cada vuelta de un píxel al de al lado; elAbismo() pinta. Así lo caro se puede repetir en un bucle:
// con un fwidth dentro, Direct3D desenrolla el bucle y compila el agujero entero tantas veces como muestras haya (4,8 s; de esta forma, 1).
// t: hacia dónde se aparta la luz; U y D: 1/r y su ancho en las tres vueltas; m: ángulo en la curva, por dónde sale y ángulo con el centro. k: cuántas veces mayor que un píxel de verdad es px.
void lanza(vec3 d, float k, out vec3 t, out vec3 U, out vec3 D, out vec3 m){
  float co = clamp(-dot(d, uE), -1., 1.), th = acos(co); t = d + uE*co; float st = length(t); t /= max(st, 1e-5);
  float g = th < uM.x ? 1. - th/uM.x : (th - uM.x)/(3.14159 - uM.x), x = .5 + (th < uM.x ? -.5 : .5)*pow(max(g, 0.), .33333), a = atan(-dot(uE, uN), dot(t, uN)); a += step(a, 0.)*3.14159265;
  vec2 T0 = textureLod(uTabla, vec2(x, a/9.42477796), 0.).rg, T1 = textureLod(uTabla, vec2(x, (a + 3.14159265)/9.42477796), 0.).rg, T2 = textureLod(uTabla, vec2(x, (a + 6.2831853)/9.42477796), 0.).rg;
  U = vec3(T0.r, T1.r, T2.r); D = clamp(fwidth(U)*k, vec3(1e-5), vec3(3.)); m = vec3(a, T0.g, th);
}
// En deja queda cuánto se ve de lo que haya detrás; con SUELTO, sin estrellas.
float deja = 0.;
vec3 elAbismo(vec3 d, float px, vec3 t, vec3 U, vec3 D, vec3 m){
  float a = m.x, th = m.z, A, W; vec3 c = vec3(0.); float lleno = 0., luz = 1.;
  // el disco, en su primera, segunda y tercera vuelta: por delante, doblado por encima y por debajo, y el hilo que ciñe la sombra`);
pon('float sale = T0.g, ve =', 'float sale = m.y, ve =');
pon('return min(max(c, 0.)*uFuerza, vec3(40.));\n}`;', 'return min(max(c, 0.)*uFuerza, vec3(40.));\n}\nvec3 elAbismo(vec3 d, float px, float k){ vec3 t, U, D, m; lanza(d, k, t, U, D, m); return elAbismo(d, px, t, U, D, m); }`;');
pon('uniform float uReloj; ${VER}', 'uniform float uReloj; uniform int uMuestras; ${VER}');
entre('  if (r < 1.) { float p0 = uPx/uOjo.z*uZoom*.8,', '    #endif\n', `  float p0 = uPx/uOjo.z*uZoom*.8, px = p0 + L.z*(.75 + .5*r), p1 = uMuestras > 1 ? p0 + (px - p0)*.62 : px; vec2 eje = q*uZoom*(1. + .05*r*r) + L.xy; vec3 d = normalize(uMira*vec3(eje, -1.)), ds[4], t[4], U[4], D[4], m[4];
  for (int j = 0; j < 4; j++) { float a = 2.39996*float(j) + 1.; ds[j] = uMuestras > 1 ? normalize(uMira*vec3(eje + vec2(cos(a), sin(a))*L.z*(.35 + .22*float(j)), -1.)) : d; lanza(ds[j], p1/p0, t[j], U[j], D[j], m[j]); }
  if (r < 1.) { vec3 v = vec3(0.);
    // uMuestras es un uniform a propósito: con un número fijo, Direct3D desenrolla el bucle
    for (int j = 0; j < uMuestras; j++) v += elAbismo(ds[j], p1, t[j], U[j], D[j], m[j]); v /= float(uMuestras);
`);
pon("defines: { MUESTRAS: S.calidad === 'bajo' ? 1 : 4 }, ", '');
pon('uReloj: u(0), uDcha: u(abismo.dcha)', "uReloj: u(0), uMuestras: u(S.calidad === 'bajo' ? 1 : 4), uDcha: u(abismo.dcha)");
fs.writeFileSync(process.argv[3], s); console.log('puesto');
