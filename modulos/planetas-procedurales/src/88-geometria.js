/* ================================================================== */
/*  Esferas                                                             */
/* ================================================================== */
// Las mismas de THREE.SphereGeometry, punto por punto, pero sin volver a calcular lo que no cambia: un planeta con
// nubes, aire y lunas lleva una docena, y construirlas era casi todo lo que tardaba en crearse.
// Los índices, las normales y las uv se comparten entre esferas iguales, así que nadie debe escribir en ellos.

const PLANTILLAS = new Map();

function plantilla(w, h, theta) {
  const k = `${w}|${h}|${theta}`;
  let p = PLANTILLAS.get(k);
  if (p) return p;
  const n = (w + 1) * (h + 1), entera = theta >= Math.PI;
  p = { n, entera, cp: new Float64Array(w + 1), sp: new Float64Array(w + 1), ct: new Float64Array(h + 1), st: new Float64Array(h + 1), unidad: null };
  for (let i = 0; i <= w; i++) { p.cp[i] = Math.cos((i / w) * Math.PI * 2); p.sp[i] = Math.sin((i / w) * Math.PI * 2); }
  for (let j = 0; j <= h; j++) { p.ct[j] = Math.cos((j / h) * theta); p.st[j] = Math.sin((j / h) * theta); }
  p.normal = new Float32Array(n * 3); p.uv = new Float32Array(n * 2);
  p.indice = new (n > 65535 ? Uint32Array : Uint16Array)(((h - 1) * 2 + (entera ? 0 : 1)) * w * 3);
  let a = 0, b = 0;
  for (let j = 0; j <= h; j++) {
    const du = j === 0 ? 0.5 / w : j === h && entera ? -0.5 / w : 0;
    for (let i = 0; i <= w; i++) {
      p.normal[a++] = -p.cp[i] * p.st[j]; p.normal[a++] = p.ct[j]; p.normal[a++] = p.sp[i] * p.st[j];
      p.uv[b++] = i / w + du; p.uv[b++] = 1 - j / h;
    }
  }
  a = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const q = j * (w + 1) + i, r = q + w + 1;
    if (j !== 0) { p.indice[a++] = q + 1; p.indice[a++] = q; p.indice[a++] = r + 1; }
    if (j !== h - 1 || !entera) { p.indice[a++] = q; p.indice[a++] = r; p.indice[a++] = r + 1; }
  }
  // Las auroras traen cada una su ángulo: no se guardan
  if (entera) PLANTILLAS.set(k, p);
  return p;
}

/** Como `new THREE.SphereGeometry(radio, w, h, 0, 2π, 0, theta)`. */
function esfera(radio, w, h, theta = Math.PI) {
  const p = plantilla(w, h, theta), { cp, sp, ct, st } = p;
  let pos = radio === 1 ? p.unidad : null;
  if (!pos) {
    pos = new Float32Array(p.n * 3);
    for (let j = 0, a = 0; j <= h; j++) {
      const s = st[j], y = radio * ct[j];
      for (let i = 0; i <= w; i++) { pos[a++] = -radio * cp[i] * s; pos[a++] = y; pos[a++] = radio * sp[i] * s; }
    }
    if (radio === 1) p.unidad = pos;
  }
  const g = new THREE.SphereGeometry(radio, 3, 2); // la más pequeña, para que siga siendo una SphereGeometry; ahora se cambia por dentro
  Object.assign(g.parameters, { widthSegments: w, heightSegments: h, thetaLength: theta });
  g.setIndex(new THREE.BufferAttribute(p.indice, 1));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(p.normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
  if (p.entera) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radio);
  return g;
}
