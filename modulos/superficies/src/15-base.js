
/* ---------------------------------------------------------------------
   Base: plataforma de aterrizaje, La Malkevnia posada, tren de aterrizaje,
   ascensor de luz para subir y bajar, balizas y haz para encontrarla.
   --------------------------------------------------------------------- */
/** Junta las mallas quietas que comparten material: la nave pasa de más de 200 dibujos a unas pocas decenas. */
function fundirMallas(raiz, fuera = []) {
  raiz.updateMatrixWorld(true); const inv = raiz.matrixWorld.clone().invert(), M = new THREE.Matrix4(), Nm = new THREE.Matrix3(), p = V3(); const grupos = new Map();
  raiz.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.material.isShaderMaterial || !o.visible) return;
    for (let q = o; q && q !== raiz; q = q.parent) if (fuera.includes(q)) return;
    const k = o.material.uuid + '|' + o.renderOrder; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(o);
  });
  for (const lista of grupos.values()) {
    if (lista.length < 2) continue; const pos = [], nor = [], uv = [], idx = []; let sombra = false;
    for (const o of lista) {
      const g = o.geometry, a = g.attributes, base = pos.length / 3; M.multiplyMatrices(inv, o.matrixWorld); Nm.getNormalMatrix(M); const giro = M.determinant() < 0; sombra = sombra || o.castShadow;
      for (let k = 0; k < a.position.count; k++) { p.fromBufferAttribute(a.position, k).applyMatrix4(M); pos.push(p.x, p.y, p.z); p.fromBufferAttribute(a.normal, k).applyMatrix3(Nm).normalize(); nor.push(p.x, p.y, p.z); if (a.uv) uv.push(a.uv.getX(k), a.uv.getY(k)); else uv.push(0, 0); }
      const n = g.index ? g.index.count : a.position.count; for (let k = 0; k < n; k += 3) { const i0 = g.index ? g.index.getX(k) : k, i1 = g.index ? g.index.getX(k + 1) : k + 1, i2 = g.index ? g.index.getX(k + 2) : k + 2; if (giro) idx.push(base + i0, base + i2, base + i1); else idx.push(base + i0, base + i1, base + i2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, lista[0].material); m.renderOrder = lista[0].renderOrder; m.castShadow = sombra; raiz.add(m); for (const o of lista) { o.parent.remove(o); o.geometry.dispose(); }
  }
}

/** Rumbo con las mejores vistas desde el origen: agua o relieve a lo lejos y nada que tape de cerca. */
function mejorVista(campo) {
  let mejor = 0, nota = -1e9; const y0 = campo.pad.y + 2;
  for (let k = 0; k < 32; k++) {
    const a = k / 32 * TAU; let s = 0, corte = -9, ant = 0;
    for (const d of [70, 130, 220, 360, 600, 950, 1500, 2400]) for (const w of [-0.22, 0, 0.22]) {
      const h = campo.altura(-Math.sin(a + w) * d, -Math.cos(a + w) * d), an = (Math.max(h, campo.nivelLiquido) - y0) / d;
      if (d < 200 && an > 0.10) s -= an * 26; if (an > corte && w === 0) corte = an; if (d > 500) s += clamp(an, 0, 0.30) * 13; if (campo.liquido && h < 0 && d > 100) s += 0.42 * (d < 1000 ? 1 : 0.4); s += Math.min(1, Math.abs(an - ant) * 5) * 0.12; ant = an;
    }
    if (s > nota) { nota = s; mejor = a; }
  }
  return mejor;
}

function crearBase(P, U, campo, opts, uPerfil) {
  const grupo = new THREE.Group(); grupo.name = 'sp-base'; const basura = []; const guardar = (x) => { basura.push(x); return x; };
  const R = 26, yD = campo.pad.y + 0.5, S = 3.4, EJE = 2.51 * S + 0.42, flota = P.arq === 'nubes';
  const ha = colorHSL(P.pal.atmo); const acento = hsl(ha.s < 0.08 ? 0.74 : ha.h, Math.max(0.55, ha.s), 0.62), lila = new THREE.Color(0.71, 0.61, 1);
  const vista = opts.vista ?? mejorVista(campo);
  const rumbo = vista + Math.PI / 2; // la nave queda de costado a las vistas

  /* --- cubierta --- */
  const W = 2048, lz = document.createElement('canvas'); lz.width = lz.height = W; const g = lz.getContext('2d'); const px = (m) => m / (2 * (R + 0.5)) * W;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, W); g.translate(W / 2, W / 2);
  const aro = (r, ancho, col) => { g.strokeStyle = col; g.lineWidth = px(ancho); g.beginPath(); g.arc(0, 0, px(r), 0, TAU); g.stroke(); };
  g.globalCompositeOperation = 'lighter';
  aro(23.4, 0.34, '#0f0'); aro(10.6, 0.22, '#0f0'); aro(24.6, 0.12, '#f00'); aro(22.2, 0.12, '#f00');
  for (let k = 0; k < 72; k++) { g.save(); g.rotate(k / 72 * TAU); g.fillStyle = k % 6 === 0 ? '#f00' : '#700'; g.fillRect(px(20.4), -px(0.06), px(k % 6 === 0 ? 1.3 : 0.7), px(0.12)); g.restore(); }
  for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * Math.PI / 2 + Math.PI / 4); g.fillStyle = '#c00'; for (let j = 0; j < 5; j++) { g.beginPath(); g.moveTo(px(12.4 + j * 1.5), -px(0.55)); g.lineTo(px(13.2 + j * 1.5), 0); g.lineTo(px(12.4 + j * 1.5), px(0.55)); g.lineTo(px(12.75 + j * 1.5), px(0.55)); g.lineTo(px(13.55 + j * 1.5), 0); g.lineTo(px(12.75 + j * 1.5), -px(0.55)); g.fill(); } g.restore(); }
  g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle'; const letras = (t, r, tam, esp, a0) => { g.font = `700 ${px(tam)}px Orbitron, "Exo 2", sans-serif`; for (let i = 0; i < t.length; i++) { g.save(); g.rotate(a0 + (i - (t.length - 1) / 2) * esp / r); g.translate(0, -px(r)); g.fillText(t[i], 0, 0); g.restore(); } };
  letras('LA MALKEVNIA', 17.6, 1.7, 1.75, 0); letras('LA MALKEVNIA', 17.6, 1.7, 1.75, Math.PI); letras(sinNorm(P.nombre).toUpperCase().slice(0, 22), 14.7, 0.8, 0.9, 0); letras(sinNorm(P.nombre).toUpperCase().slice(0, 22), 14.7, 0.8, 0.9, Math.PI);
  // rayas de peligro bajo las toberas y alrededor del ascensor
  const dec = guardar(new THREE.CanvasTexture(lz)); dec.anisotropy = 8; dec.generateMipmaps = true; dec.minFilter = THREE.LinearMipmapLinearFilter;
  const uC = { uDec: { value: dec }, uAcento: { value: acento }, uGiro: { value: new THREE.Vector2(Math.cos(rumbo), Math.sin(rumbo)) }, uSueloRef: { value: uPerfil.uC1.value }, uAct: { value: 0 }, uAsc: { value: new THREE.Vector3() } };
  const matC = guardar(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.55 }));
  parchear(matC, U, 'cubierta', { uniforms: uC, vertPars: 'varying vec3 vSpLoc;\n', vertBegin: '#include <begin_vertex>\nvSpLoc=position;',
    fragPars: 'varying vec3 vSpLoc;uniform sampler2D uDec;uniform vec3 uAcento;uniform vec2 uGiro;uniform float uAct;uniform vec3 uAsc;\nvec3 cDec;vec4 cN;\n' + GLSL_ESPEJO,
    color: /* glsl */`
      vec2 q=vec2(vSpLoc.x*uGiro.x-vSpLoc.z*uGiro.y,vSpLoc.x*uGiro.y+vSpLoc.z*uGiro.x);
      float cr=length(vSpLoc.xz);
      cDec=texture2D(uDec,q/${(2 * (R + 0.5)).toFixed(2)}+0.5).rgb*step(0.5,vSpLoc.y+1.0);
      cN=texture2D(uTexN,vSpLoc.xz*0.043)*0.6+texture2D(uTexN,vSpLoc.zx*0.21+0.3)*0.4;
      // planchas: anillos y radios, con junta fina
      float an=atan(vSpLoc.z,vSpLoc.x)/6.2831853; float ani=floor(cr/2.6); float nr=max(6.0,floor(ani*6.0)); vec2 pl=vec2(fract(cr/2.6)*2.6,fract(an*nr+ani*0.37)*6.2831853*cr/nr); vec2 fin=vec2(2.6,6.2831853*cr/nr)-pl; vec2 aw=fwidth(vSpLoc.xz)*1.2;
      float junta=1.0-smoothstep(0.02,0.045+aw.x+aw.y,min(min(pl.x,pl.y),min(fin.x,fin.y))); junta*=1.0-smoothstep(0.05,0.35,aw.x+aw.y);
      float idp=fract(sin(ani*17.3+floor(an*nr+ani*0.37)*7.7)*4375.5);
      vec3 base=mix(vec3(0.085,0.080,0.115),vec3(0.150,0.140,0.190),idp)*(0.65+0.7*cN.g);
      base=mix(base,vec3(0.02),junta*0.8);
      float bar=step(24.75,cr)*step(0.5,fract(an*96.0)); base=mix(base,mix(vec3(0.02),vec3(0.55,0.42,0.10),bar),step(24.75,cr)*0.75);
      float dA=distance(vSpLoc.xz,uAsc.xz); float ba2=step(0.5,fract((atan(vSpLoc.z-uAsc.z,vSpLoc.x-uAsc.x)/6.2831853)*24.0)); base=mix(base,mix(vec3(0.02),vec3(0.5,0.45,0.75),ba2),smoothstep(2.45,2.4,dA)*smoothstep(1.75,1.8,dA)*0.85);
      base=mix(base,vec3(0.62,0.60,0.72)*(0.6+0.5*cN.r),cDec.r*(0.55+0.45*smoothstep(0.25,0.5,cN.b)));
      base=mix(base,base*0.6+uZenith*0.02,smoothstep(9.0,2.0,length(vSpLoc.xz))*0.4);
      diffuseColor.rgb=base;`,
    rough: 'roughnessFactor=mix(0.62,0.30,smoothstep(0.35,0.6,cN.g));',
    emis: 'float ond=0.55+0.45*sin(cr*1.1-uT*2.6); totalEmissiveRadiance+=uAcento*cDec.g*(0.55+0.9*uNight)*mix(0.65,1.0+0.8*ond,uAct);',
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kF=pow(clamp(1.0-abs(dot(kN,kV)),0.0,1.0),4.0);\noutgoingLight+=spEspejo(kV,kN,roughnessFactor)*(diffuseColor.rgb*0.6+0.28*kF);' });
  const disco = new THREE.Mesh(guardar(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2)), matC); disco.position.y = yD; disco.receiveShadow = true; grupo.add(disco);
  // canto, faldón y, si flota, la panza de la plataforma
  const M = new Malla(), gris = new THREE.Color(0.16, 0.15, 0.2), osc = new THREE.Color(0.07, 0.065, 0.09), neg = new THREE.Color(0, 0, 0);
  if (flota) M.torno(0, 0, 0, [[0.4, -34], [1.1, -30], [1.4, -22], [2.6, -18], [2.8, -14], [6, -10.5], [6.4, -9.6], [14, -5.6], [15, -5], [22, -2.6], [26.6, -1.6], [27.2, -0.6], [26, 0.02]], 64, (t, u) => (Math.floor(u * 16) % 2 ? gris : osc));
  else M.torno(0, 0, 0, [[29.4, -1.6], [28.2, -0.46], [27.0, -0.10], [26.0, 0.0]], 96, (t, u) => (Math.floor(u * 48) % 2 ? gris : osc));
  /* --- balizas --- */
  for (let k = 0; k < 16; k++) { const a = (k + 0.5) / 16 * TAU, x = Math.cos(a) * 25.3, z = Math.sin(a) * 25.3; M.torno(x, 0, z, [[0.22, 0], [0.2, 0.5], [0.13, 0.62], [0.13, 0.9]], 8, gris); M.bulto(x, 1.0, z, 0.16, 0.16, 0.16, 1, acento, { em: 1, fa: k / 16 }); }
  // cuatro focos altos con pie
  for (let k = 0; k < 4; k++) { const a = rumbo + Math.PI / 4 + k * Math.PI / 2, x = Math.cos(a) * 24, z = Math.sin(a) * 24; M.torno(x, 0, z, [[0.4, 0], [0.32, 0.3], [0.12, 0.5], [0.09, 5.2]], 8, gris); M.caja(x - Math.cos(a) * 0.3, 5.3, z - Math.sin(a) * 0.3, 0.9, 0.18, 0.5, osc, { ry: -a }); M.caja(x - Math.cos(a) * 0.36, 5.19, z - Math.sin(a) * 0.36, 0.7, 0.05, 0.36, new THREE.Color(1, 0.9, 0.75), { ry: -a, em: 0.9, fa: 2 }); }
  const uP = { uSueloRef: uC.uSueloRef };
  const matP = guardar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6 }));
  parchear(matP, U, 'pieza', { uniforms: uP, vertPars: 'attribute vec4 aDat;varying vec4 vDat;\n', vertBegin: '#include <begin_vertex>\nvDat=aDat;', fragPars: 'varying vec4 vDat;\n' + GLSL_ESPEJO,
    emis: 'float par=vDat.w>1.5?uNight:0.35+0.65*pow(0.5+0.5*sin(uT*2.4-vDat.w*6.2831853*2.0),6.0)*1.6; totalEmissiveRadiance+=vColor*vDat.y*(0.5+2.2*uNight)*par;',
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kF=pow(clamp(1.0-abs(dot(kN,kV)),0.0,1.0),4.0);\noutgoingLight+=spEspejo(kV,kN,0.4)*(diffuseColor.rgb*0.7+0.2*kF);' });
  const piezas = new THREE.Mesh(guardar(M.geo()), matP); piezas.position.y = yD; piezas.castShadow = true; piezas.receiveShadow = true; grupo.add(piezas);

  /* --- La Malkevnia --- */
  const ext = (opts.nave || crearNaveExterior)(THREE); const nave = new THREE.Group(); nave.name = 'sp-nave'; const casco = new THREE.Group(); casco.scale.setScalar(S); casco.add(ext.object); nave.add(casco); grupo.add(nave);
  { // el anillo gira aparte; lo demás se funde
    const hijos = ext.object.children.slice(), antes = hijos.map((c) => c.rotation.z); ext.update(0.5, 0, { speed: 0 }); const giran = hijos.filter((c, i) => c.rotation.z !== antes[i] && c.children.length); const plato = ext.object.userData.dish ? [ext.object.userData.dish] : [];
    ext.object.traverse((o) => { if (o.isMesh && !o.material.isShaderMaterial && !o.material.transparent && o.material.isMeshStandardMaterial) o.castShadow = true; });
    for (const c of giran) fundirMallas(c, plato); fundirMallas(ext.object, [...giran, ...plato]);
    const hechos = new Set(); ext.object.traverse((o) => { const m = o.material; if (o.isMesh && m?.isMeshStandardMaterial && !hechos.has(m)) { hechos.add(m); parchear(m, U, 'nave', { uniforms: uP, fragPars: GLSL_ESPEJO, final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kF=pow(clamp(1.0-abs(dot(kN,kV)),0.0,1.0),4.0);\noutgoingLight+=spEspejo(kV,kN,roughnessFactor)*(diffuseColor.rgb*(0.25+0.75*metalnessFactor)+0.35*kF*(1.0-roughnessFactor*0.7));' }); m.needsUpdate = true; } if (o.isPointLight || o.isSpotLight) o.visible = false; });
  }
  // tren de aterrizaje: cuatro patas telescópicas (en metros, colgadas del eje de la nave)
  const tren = new THREE.Group(); nave.add(tren); const patas = [];
  for (const [z, xa, xp, ya] of [[-3.75 * S, 1.2, 4.6, -1.0], [3.35 * S, 1.6, 5.4, -1.4]]) for (const l of [1, -1]) {
    const T = new Malla(), H = EJE + ya, dx = xp - xa; // el origen es el anclaje; el pie queda en y = −H
    T.tubo([V3(0, 0.6, 0), V3(l * dx * 0.42, -H * 0.42, 0)], 0.34, 10, gris, { tapa: false }); T.tubo([V3(l * dx * 0.36, -H * 0.36, 0), V3(l * dx, -H + 0.3, 0)], 0.2, 10, new THREE.Color(0.5, 0.48, 0.58), { tapa: false });
    T.tubo([V3(0, 0.2, z < 0 ? 1.9 : -1.9), V3(l * dx * 0.72, -H * 0.72, 0)], 0.10, 8, osc, { tapa: false }); T.torno(l * dx, -H, 0, [[1.05, 0], [1.0, 0.16], [0.5, 0.34], [0.24, 0.5]], 16, gris); T.torno(l * dx, -H + 0.17, 0, [[1.01, 0], [1.01, 0.05]], 16, acento, { em: 0.5, fa: 0.2 });
    const m = new THREE.Mesh(guardar(T.geo()), matP); m.castShadow = true; m.position.set(l * xa, ya, z); tren.add(m); patas.push({ m, x: l * xp, z });
  }
  /* --- ascensor de luz --- */
  const zA = -2.75 * S, altoA = EJE - 0.62 * S; const asc = new THREE.Group(); nave.add(asc); asc.position.set(0, -EJE, zA);
  const matA = guardar(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, uK: { value: 1 }, uCol: { value: lila.clone().lerp(acento, 0.35) }, uNight: U.uNight }, vertexShader: 'varying vec2 vU;varying float vF;void main(){vU=uv;vec3 n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.0);vF=abs(dot(n,normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}', fragmentShader: 'varying vec2 vU;varying float vF;uniform float uT,uK,uNight;uniform vec3 uCol;void main(){float l=smoothstep(0.86,1.0,fract(vU.y*7.0-uT*0.6));float b=pow(1.0-vF,2.2);float a=(0.05+0.20*b+l*0.22)*(0.45+0.55*(1.0-vU.y))*uK*(0.55+0.9*uNight);gl_FragColor=vec4(uCol*a*1.6,1.0);}' }));
  const tubo = new THREE.Mesh(guardar(new THREE.CylinderGeometry(1.15, 1.35, altoA, 40, 1, true).translate(0, altoA / 2, 0)), matA); tubo.renderOrder = 6; asc.add(tubo);
  const A = new Malla(); A.torno(0, 0, 0, [[1.42, 0], [1.42, 0.10], [1.3, 0.13], [0, 0.13]], 40, gris); A.torno(0, 0.02, 0, [[1.44, 0], [1.44, 0.05]], 40, lila, { em: 0.9, fa: 0.1 }); const plato = new THREE.Mesh(guardar(A.geo()), matP); plato.receiveShadow = true; asc.add(plato);
  const A2 = new Malla(); A2.torno(0, altoA, 0, [[1.6, -0.12], [1.62, 0.5], [1.2, 0.6]], 40, osc); A2.torno(0, altoA, 0, [[1.18, -0.10], [1.58, -0.13]], 40, lila, { em: 1, fa: 0.1 }); asc.add(new THREE.Mesh(guardar(A2.geo()), matP));

  /* --- haz de luz para encontrar la plataforma desde lejos --- */
  const matH = guardar(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: acento }, uK: { value: 0 } }, vertexShader: 'varying vec2 vU;varying float vF;void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vF=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}', fragmentShader: 'varying vec2 vU;varying float vF;uniform vec3 uCol;uniform float uK;void main(){gl_FragColor=vec4(uCol*pow(1.0-vU.y,1.6)*smoothstep(0.0,0.9,vF)*uK,1.0);}' }));
  const haz = new THREE.Mesh(guardar(new THREE.CylinderGeometry(1.5, 1.5, 1100, 20, 1, true).translate(0, 550, 0)), matH); haz.position.y = yD + EJE * 1.7; haz.renderOrder = 7; haz.frustumCulled = false; grupo.add(haz);

  /* --- polvareda del aterrizaje --- */
  const nPol = 56, gP = guardar(new THREE.InstancedBufferGeometry()); gP.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); gP.setIndex([0, 1, 2, 0, 2, 3]); const aP = new Float32Array(nPol * 4); for (let k = 0; k < nPol; k++) { aP[k * 4] = k / nPol * TAU + hash2(k, 1, 3) * 0.3; aP[k * 4 + 1] = hash2(k, 2, 3); aP[k * 4 + 2] = hash2(k, 3, 3); aP[k * 4 + 3] = hash2(k, 4, 3); } gP.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); gP.instanceCount = nPol;
  const matPol = guardar(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0 }, uF: { value: 0 }, uCol: { value: mixColor(P.pal.tierra[1], P.pal.tierra[2], 0.4) }, uTexN: U.uTexN, uDia: U.uDia, uHorizon: U.uHorizon, uT: U.uT }, vertexShader: 'attribute vec4 aP;uniform float uK,uT;varying vec2 vU;varying vec4 vP;void main(){vU=position.xy;vP=aP;float r=mix(7.0,34.0+aP.y*16.0,uK);float s=mix(3.0,9.0+aP.z*7.0,uK);vec3 c=vec3(cos(aP.x)*r,s*0.42*(0.4+aP.w*0.6),sin(aP.x)*r);vec4 mv=modelViewMatrix*vec4(c,1.0);float a=aP.w*6.28+uT*0.12;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;mv.xy+=q*s;gl_Position=projectionMatrix*mv;}', fragmentShader: 'uniform sampler2D uTexN;uniform float uF,uDia;uniform vec3 uCol,uHorizon;varying vec2 vU;varying vec4 vP;void main(){float d=length(vU);float n=texture2D(uTexN,vU*0.16+vP.yz).r*0.6+texture2D(uTexN,vU*0.5+vP.zw).g*0.4;float a=smoothstep(1.0,0.2,d+(n-0.5)*0.9)*uF*0.42;gl_FragColor=vec4(uCol*(0.12+0.75*uDia)+uHorizon*0.25,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  const polvo = new THREE.Mesh(gP, matPol); polvo.position.y = yD; polvo.frustumCulled = false; polvo.visible = false; polvo.renderOrder = 8; grupo.add(polvo);

  const est = { rampa: 1, tren: 1, vel: 0, posada: true, tPolvo: 9, act: 0 }; const _v = V3();
  const posada = () => { nave.position.set(0, yD + EJE, 0); nave.rotation.set(0, rumbo, 0, 'YXZ'); est.posada = true; est.vel = 0; est.tren = 1; est.rampa = 1; aplicar(); };
  const aplicar = () => { for (const p of patas) p.m.scale.y = Math.max(0.03, est.tren); tren.visible = est.tren > 0.01; asc.visible = est.rampa > 0.01; asc.scale.set(1, Math.max(0.02, est.rampa), 1); matA.uniforms.uK.value = est.rampa; };
  posada(); nave.updateMatrixWorld(true); const pA = V3(0, 0, zA).applyAxisAngle(V3(0, 1, 0), rumbo); uC.uAsc.value.set(pA.x, 0, pA.z);
  const cols = patas.map((p) => { const q = V3(p.x, 0, p.z).applyAxisAngle(V3(0, 1, 0), rumbo); return { t: 'cil', x: q.x, z: q.z, y: yD, r: 1.0, h: 0.34, alto: 3 }; });
  for (let k = 0; k < 4; k++) { const a = rumbo + Math.PI / 4 + k * Math.PI / 2; cols.push({ t: 'cil', x: Math.cos(a) * 24, z: Math.sin(a) * 24, y: yD, r: 0.35, h: 6 }); }
  let tEx = 0;
  return {
    grupo, nave, est, R, yD, S, EJE, vista, rumbo, acento, ascensor: { x: pA.x, z: pA.z, alto: altoA, r: 1.3 }, colisionadores: cols, flota, posada, aplicar, asc,
    /** Altura de la cubierta en (x, z), o −Infinity si queda fuera. */
    suelo(x, z) { const d = Math.hypot(x, z); if (d <= R) return yD; if (flota || d > R + 2.6) return -Infinity; return yD - (d - R) / 2.6 * 0.95; },
    levantarPolvo() { est.tPolvo = 0; polvo.visible = !flota && P.densAtmo >= 0; },
    luces(cam, out) { const n = U.uNight.value; const d = Math.hypot(cam.x - pA.x, cam.z - pA.z); if (est.rampa > 0.1 && d < 40) out.push({ f: 3 / (1 + d * d * 0.004), x: pA.x, y: yD + 1.6, z: pA.z, r: 13, k: 0.7 + n * 0.9, c: lila }); if (n > 0.2) for (let k = 0; k < 4; k++) { const c = cols[4 + k], e = Math.hypot(cam.x - c.x, cam.z - c.z); if (e < 45) out.push({ f: 2 * n / (1 + e * e * 0.006), x: c.x * 0.97, y: yD + 5, z: c.z * 0.97, r: 20, k: 2.6 * n, c: est.calido || (est.calido = new THREE.Color(1, 0.86, 0.66)) }); } return out; },
    update(dt, cam, ec) {
      tEx += dt; ext.update(est.posada ? 0 : dt, tEx, { speed: est.vel }); est.act = lerp(est.act, est.posada ? 0 : 1, damp(2, dt)); uC.uAct.value = est.act;
      const d = _v.set(cam.x, 0, cam.z).length(); matH.uniforms.uK.value = smooth(45, 170, d) * lerp(0.22, 0.5, U.uNight.value); haz.visible = matH.uniforms.uK.value > 0.005; haz.scale.x = haz.scale.z = clamp(d / 260, 0.6, 5);
      if (est.tPolvo < 5) { est.tPolvo += dt; const k = est.tPolvo / 5; matPol.uniforms.uK.value = easeOut(k); matPol.uniforms.uF.value = smooth(0, 0.08, k) * Math.pow(1 - k, 1.4); } else polvo.visible = false;
    },
    dispose() { for (const b of basura) b.dispose?.(); ext.object.traverse((o) => { o.geometry?.dispose?.(); if (o.material) for (const m of [].concat(o.material)) { for (const k of ['map', 'roughnessMap', 'bumpMap', 'emissiveMap', 'normalMap']) m[k]?.dispose?.(); m.dispose(); } }); ext.object.userData.dispose?.(); },
  };
}
