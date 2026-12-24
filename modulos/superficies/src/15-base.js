
/* ---------------------------------------------------------------------
   Base: plataforma de aterrizaje con la Libélula posada, el sitio desde el
   que se sube, balizas, focos y el haz para encontrarla desde lejos.
   --------------------------------------------------------------------- */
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

function crearBase(P, U, campo, opts, uPerfil, Q) {
  const grupo = new THREE.Group(); grupo.name = 'sp-base'; const basura = []; const guardar = (x) => { basura.push(x); return x; };
  const flota = P.arq === 'nubes', R = campo.pad.cubierta, f = R / 26, yD = campo.pad.y + 0.5, EJE = LIB_EJE; // f: los dibujos de la cubierta están pensados para 26 m
  const ha = colorHSL(P.pal.atmo); const acento = hsl(ha.s < 0.08 ? 0.74 : ha.h, Math.max(0.55, ha.s), 0.62), lila = new THREE.Color(0.71, 0.61, 1);
  const vista = opts.vista ?? mejorVista(campo);
  const rumbo = vista + Math.PI / 2; // la nave queda de costado a las vistas

  const nevado = 0.92 * smooth(campo.nieve - 16, campo.nieve + 8, campo.pad.y), suelo = uPerfil.uC1.value.clone().lerp(uPerfil.uNieve.value, nevado); // el color de lo que rodea la plataforma

  /* --- cubierta --- */
  const W = Q.nivelCueva === 'baja' ? 1024 : 2048, lz = document.createElement('canvas'); lz.width = lz.height = W; const g = lz.getContext('2d'); const px = (m) => m / 53 * W;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, W); g.translate(W / 2, W / 2);
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 72; k++) { g.save(); g.rotate(k / 72 * TAU); g.fillStyle = k % 6 === 0 ? '#f00' : '#700'; g.fillRect(px(20.4), -px(0.06), px(k % 6 === 0 ? 1.3 : 0.7), px(0.12)); g.restore(); }
  for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * Math.PI / 2 + Math.PI / 4); g.fillStyle = '#c00'; for (let j = 0; j < 5; j++) { g.beginPath(); g.moveTo(px(12.4 + j * 1.5), -px(0.55)); g.lineTo(px(13.2 + j * 1.5), 0); g.lineTo(px(12.4 + j * 1.5), px(0.55)); g.lineTo(px(12.75 + j * 1.5), px(0.55)); g.lineTo(px(13.55 + j * 1.5), 0); g.lineTo(px(12.75 + j * 1.5), -px(0.55)); g.fill(); } g.restore(); }
  g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle'; const letras = (t, r, tam, esp, a0) => { g.font = `700 ${px(tam)}px Orbitron, "Exo 2", sans-serif`; for (let i = 0; i < t.length; i++) { g.save(); g.rotate(a0 + (i - (t.length - 1) / 2) * esp / r); g.translate(0, -px(r)); g.fillText(t[i], 0, 0); g.restore(); } };
  letras('LA MALKEVNIA', 17.6, 1.7, 1.75, 0); letras('LA MALKEVNIA', 17.6, 1.7, 1.75, Math.PI); letras(sinNorm(P.nombre).toUpperCase().slice(0, 22), 14.7, 0.8, 0.9, 0); letras(sinNorm(P.nombre).toUpperCase().slice(0, 22), 14.7, 0.8, 0.9, Math.PI);
  const dec = guardar(new THREE.CanvasTexture(lz)); dec.anisotropy = 8; dec.generateMipmaps = true; dec.minFilter = THREE.LinearMipmapLinearFilter;
  const uC = { uDec: { value: dec }, uAcento: { value: acento }, uGiro: { value: new THREE.Vector2(Math.cos(rumbo), Math.sin(rumbo)) }, uSueloRef: { value: suelo }, uAct: { value: 0 }, uAsc: { value: new THREE.Vector3() } };
  const matC = guardar(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.3 }));
  parchear(matC, U, 'cubierta', { uniforms: uC, vertPars: 'varying vec3 vSpLoc;\n', vertBegin: '#include <begin_vertex>\nvSpLoc=position;',
    fragPars: 'varying vec3 vSpLoc;uniform sampler2D uDec;uniform vec3 uAcento;uniform vec2 uGiro;uniform float uAct;uniform vec3 uAsc;\nvec3 cDec;vec4 cN;\n' + GLSL_ESPEJO,
    color: /* glsl */`
      vec2 q=vec2(vSpLoc.x*uGiro.x-vSpLoc.z*uGiro.y,vSpLoc.x*uGiro.y+vSpLoc.z*uGiro.x);
      float cr=length(vSpLoc.xz);
      cDec=texture2D(uDec,q/${(53 * f).toFixed(3)}+0.5).rgb*step(0.5,vSpLoc.y+1.0);
      { float ac=fwidth(cr)*0.9; vec4 dr=abs(vec4(${[23.4, 10.6, 24.6, 22.2].map((r) => (r * f).toFixed(2)).join(',')})-cr),an2=vec4(${[0.17, 0.11, 0.06, 0.06].map((w) => (w * Math.sqrt(f)).toFixed(3)).join(',')}); vec4 li=(1.0-smoothstep(an2,an2+ac,dr))*min(vec4(1.0),an2*2.0/ac); cDec.g=max(cDec.g,max(li.x,li.y)); cDec.r=max(cDec.r,max(li.z,li.w)); } // aros, sin textura: nítidos de cerca y de lejos
      cN=texture2D(uTexN,vSpLoc.xz*0.043)*0.6+texture2D(uTexN,vSpLoc.zx*0.21+0.3)*0.4;
      // planchas: anillos y radios, con junta fina
      const float PL=${(flota ? 2.6 : R / 6).toFixed(4)},BORDE=${(R - 1.25 * Math.sqrt(f)).toFixed(3)};
      float an=atan(vSpLoc.z,vSpLoc.x+1e-7)/6.2831853; float ani=floor(cr/PL); float nr=max(6.0,floor(ani*6.0)); vec2 pl=vec2(fract(cr/PL)*PL,fract(an*nr+ani*0.37)*6.2831853*cr/nr); vec2 fin=vec2(PL,6.2831853*cr/nr)-pl; vec2 aw=fwidth(vSpLoc.xz)*1.2;
      float junta=1.0-smoothstep(0.012,0.028+aw.x+aw.y,min(min(pl.x,pl.y),min(fin.x,fin.y))); junta*=1.0-smoothstep(0.05,0.35,aw.x+aw.y);
      float idp=fract(sin(ani*17.3+floor(an*nr+ani*0.37)*7.7)*4375.5);
      vec3 base=mix(vec3(0.085,0.080,0.115),vec3(0.150,0.140,0.190),idp)*(0.65+0.7*cN.g);
      base=mix(base,vec3(0.02),junta*0.62);
      float bar=step(BORDE,cr)*step(0.5,fract(an*${flota ? 96 : 60}.0)); base=mix(base,mix(vec3(0.02),vec3(0.55,0.42,0.10),bar),step(BORDE,cr)*0.75);
      float dA=distance(vSpLoc.xz,uAsc.xz); float ba2=step(0.5,fract((atan(vSpLoc.z-uAsc.z,vSpLoc.x-uAsc.x+1e-7)/6.2831853)*24.0)); base=mix(base,mix(vec3(0.02),vec3(0.5,0.45,0.75),ba2),smoothstep(1.12,1.08,dA)*smoothstep(0.80,0.84,dA)*0.85);
      base=mix(base,vec3(0.62,0.60,0.72)*(0.6+0.5*cN.r),cDec.r*(0.55+0.45*smoothstep(0.25,0.5,cN.b)));
      base=mix(base,base*0.6+uZenith*0.02,smoothstep(${(9 * f).toFixed(1)},${(2 * f).toFixed(1)},cr)*0.4);
      diffuseColor.rgb=base;`,
    rough: 'roughnessFactor=mix(0.86,0.62,smoothstep(0.35,0.6,cN.g));',
    emis: 'float ond=0.55+0.45*sin(cr*1.1-uT*2.6); totalEmissiveRadiance+=uAcento*cDec.g*(0.55+0.9*uNight)*mix(0.65,1.0+0.8*ond,uAct);',
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kF=pow(clamp(1.0-abs(dot(kN,kV)),0.0,1.0),4.0);\noutgoingLight+=spEspejo(kV,kN,roughnessFactor)*(diffuseColor.rgb*0.6+0.28*kF);' });
  const disco = new THREE.Mesh(guardar(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2)), matC); disco.position.y = yD; disco.receiveShadow = true; grupo.add(disco);
  // canto, faldón y, si flota, la panza de la plataforma
  const M = new Malla(), gris = new THREE.Color(0.16, 0.15, 0.2), osc = new THREE.Color(0.07, 0.065, 0.09), neg = new THREE.Color(0, 0, 0);
  if (flota) M.torno(0, 0, 0, [[0.4, -34], [1.1, -30], [1.4, -22], [2.6, -18], [2.8, -14], [6, -10.5], [6.4, -9.6], [14, -5.6], [15, -5], [22, -2.6], [26.6, -1.6], [27.2, -0.6], [26, 0.02]], 64, (t, u) => (Math.floor(u * 16) % 2 ? gris : osc));
  else M.torno(0, 0, 0, [[R + 3.4, -1.6], [R + 2.2, -0.46], [R + 1, -0.1], [R, 0]], 96, (t, u) => (Math.floor(u * 48) % 2 ? gris : osc));
  /* --- balizas --- */
  const nB = flota ? 16 : 12, rF = R - 2 * Math.sqrt(f), hF = flota ? 5.2 : 3.6;
  for (let k = 0; k < nB; k++) { const a = (k + 0.5) / nB * TAU, x = Math.cos(a) * (R - 0.7), z = Math.sin(a) * (R - 0.7); M.torno(x, 0, z, [[0.2, 0], [0.18, 0.36], [0.12, 0.46], [0.12, 0.66]], 10, gris); M.bulto(x, 0.75, z, 0.14, 0.14, 0.14, 2, acento, { em: 1, fa: k / nB }); }
  // cuatro focos altos con pie
  for (let k = 0; k < 4; k++) { const a = rumbo + Math.PI / 4 + k * Math.PI / 2, x = Math.cos(a) * rF, z = Math.sin(a) * rF; M.torno(x, 0, z, [[0.32, 0], [0.26, 0.24], [0.1, 0.4], [0.07, hF]], 10, gris); M.caja(x - Math.cos(a) * 0.24, hF + 0.08, z - Math.sin(a) * 0.24, 0.7, 0.14, 0.4, osc, { ry: -a }); M.caja(x - Math.cos(a) * 0.28, hF, z - Math.sin(a) * 0.28, 0.54, 0.05, 0.28, new THREE.Color(1, 0.9, 0.75), { ry: -a, em: 0.9, fa: 2 }); }
  const uP = { uSueloRef: uC.uSueloRef };
  const matP = guardar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6 }));
  parchear(matP, U, 'pieza', { uniforms: uP, vertPars: 'attribute vec4 aDat;varying vec4 vDat;\n', vertBegin: '#include <begin_vertex>\nvDat=aDat;', fragPars: 'varying vec4 vDat;\n' + GLSL_ESPEJO,
    emis: 'float par=vDat.w>1.5?uNight:0.35+0.65*pow(0.5+0.5*sin(uT*2.4-vDat.w*6.2831853*2.0),6.0)*1.6; totalEmissiveRadiance+=vColor*vDat.y*(0.5+2.2*uNight)*par;',
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kF=pow(clamp(1.0-abs(dot(kN,kV)),0.0,1.0),4.0);\noutgoingLight+=spEspejo(kV,kN,0.4)*(diffuseColor.rgb*0.7+0.2*kF);' });
  const piezas = new THREE.Mesh(guardar(M.geo()), matP); piezas.position.y = yD; piezas.castShadow = true; piezas.receiveShadow = true; grupo.add(piezas);

  /* --- la Libélula y el sitio desde el que se sube, a estribor de la cabina --- */
  const lib = crearLibelula(P, U, uP, Q), nave = new THREE.Group(); nave.name = 'sp-nave'; nave.add(lib.objeto); grupo.add(nave);
  const giro = (x, z) => V3(x, 0, z).applyAxisAngle(V3(0, 1, 0), rumbo), pA = giro(2.35, -1.5); uC.uAsc.value.set(pA.x, 0, pA.z);

  /* --- haz de luz para encontrar la plataforma desde lejos --- */
  const matH = guardar(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: acento }, uK: { value: 0 } }, vertexShader: 'varying vec2 vU;varying float vF;void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vF=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}', fragmentShader: 'varying vec2 vU;varying float vF;uniform vec3 uCol;uniform float uK;void main(){gl_FragColor=vec4(uCol*pow(clamp(1.0-vU.y,0.0,1.0),1.6)*smoothstep(0.0,0.9,min(vF,1.0))*uK,1.0);}' }));
  const haz = new THREE.Mesh(guardar(new THREE.CylinderGeometry(1.2, 1.2, 1100, 20, 1, true).translate(0, 550, 0)), matH); haz.position.y = yD + 3.4; haz.renderOrder = 7; haz.frustumCulled = false; grupo.add(haz);

  /* --- polvareda del aterrizaje --- */
  const nPol = 56, gP = guardar(new THREE.InstancedBufferGeometry()); gP.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); gP.setIndex([0, 1, 2, 0, 2, 3]); const aP = new Float32Array(nPol * 4); for (let k = 0; k < nPol; k++) { aP[k * 4] = k / nPol * TAU + hash2(k, 1, 3) * 0.3; aP[k * 4 + 1] = hash2(k, 2, 3); aP[k * 4 + 2] = hash2(k, 3, 3); aP[k * 4 + 3] = hash2(k, 4, 3); } gP.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); gP.instanceCount = nPol;
  const matPol = guardar(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0 }, uF: { value: 0 }, uCol: { value: mixColor(P.pal.tierra[1], P.pal.tierra[2], 0.4).lerp(uPerfil.uNieve.value, nevado) }, uTexN: U.uTexN, uDia: U.uDia, uHorizon: U.uHorizon, uT: U.uT }, vertexShader: 'attribute vec4 aP;uniform float uK,uT;varying vec2 vU;varying vec4 vP;void main(){vU=position.xy;vP=aP;float r=mix(1.6,16.0+aP.y*10.0,uK);float s=mix(1.0,4.2+aP.z*3.6,uK);vec3 c=vec3(cos(aP.x)*r,s*0.42*(0.4+aP.w*0.6),sin(aP.x)*r);vec4 mv=modelViewMatrix*vec4(c,1.0);float a=aP.w*6.28+uT*0.12;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;mv.xy+=q*s;gl_Position=projectionMatrix*mv;}', fragmentShader: 'uniform sampler2D uTexN;uniform float uF,uDia;uniform vec3 uCol,uHorizon;varying vec2 vU;varying vec4 vP;void main(){float d=length(vU);float n=texture2D(uTexN,vU*0.16+vP.yz).r*0.6+texture2D(uTexN,vU*0.5+vP.zw).g*0.4;float a=smoothstep(1.0,0.2,d+(n-0.5)*0.9)*uF*0.42;gl_FragColor=vec4(uCol*(0.12+0.75*uDia)+uHorizon*0.25,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  const polvo = new THREE.Mesh(gP, matPol); polvo.position.y = yD; polvo.frustumCulled = false; polvo.visible = false; polvo.renderOrder = 8; grupo.add(polvo);

  const est = { rampa: 1, tren: 1, alas: 1, cola: 0, vel: 0, posada: true, tPolvo: 9, act: 0 }; const _v = V3();
  const posada = () => { nave.position.set(0, yD + EJE, 0); nave.rotation.set(0, rumbo, 0, 'YXZ'); est.posada = true; est.vel = est.cola = 0; est.tren = est.rampa = est.alas = 1; };
  posada(); lib.update(0, 0, est); nave.updateMatrixWorld(true);
  const caja = (z, hx, hz, y, h) => { const q = giro(0, z); return { t: 'caja', x: q.x, z: q.z, y: yD + y, h, hx, hz, cg: Math.cos(rumbo), sg: Math.sin(rumbo) }; };
  const cols = [caja(-0.78, 0.74, 1.72, 0.95, 1.65), caja(2.3, 0.26, 1.35, 1.52, 0.55)]; // el cuerpo y la cola
  for (let k = 0; k < 4; k++) { const a = rumbo + Math.PI / 4 + k * Math.PI / 2; cols.push({ t: 'cil', x: Math.cos(a) * rF, z: Math.sin(a) * rF, y: yD, r: 0.28, h: hF }); }
  let tEx = 0;
  return {
    grupo, nave, est, R, yD, EJE, vista, rumbo, acento, puerta: { x: pA.x, z: pA.z }, colisionadores: cols, flota, posada,
    /** Altura de la cubierta en (x, z), o −Infinity si queda fuera. */
    suelo(x, z) { const d = Math.hypot(x, z); if (d <= R) return yD; if (flota || d > R + 2.6) return -Infinity; return yD - (d - R) / 2.6 * 0.95; },
    levantarPolvo() { est.tPolvo = 0; polvo.visible = !flota && P.densAtmo >= 0; },
    luces(cam, out) { const n = U.uNight.value; const d = Math.hypot(cam.x - pA.x, cam.z - pA.z); if (est.rampa > 0.1 && d < 40) out.push({ f: 3 / (1 + d * d * 0.004), x: pA.x, y: yD + 1.9, z: pA.z, r: 8, k: 0.35 + n * 0.8, c: lila }); if (!est.posada) out.push({ f: 4, x: nave.position.x, y: nave.position.y - 1.2, z: nave.position.z, r: 15, k: 1.6, c: lila }); if (n > 0.2) for (let k = 0; k < 4; k++) { const c = cols[2 + k], e = Math.hypot(cam.x - c.x, cam.z - c.z); if (e < 45) out.push({ f: 2 * n / (1 + e * e * 0.006), x: c.x * 0.97, y: yD + hF - 0.2, z: c.z * 0.97, r: flota ? 20 : 13, k: (flota ? 2.4 : 1.5) * n, c: est.calido || (est.calido = new THREE.Color(1, 0.86, 0.66)) }); } return out; },
    update(dt, cam, ec) {
      tEx += dt; lib.update(dt, tEx, est, cam); est.act = lerp(est.act, est.posada ? 0 : 1, damp(2, dt)); uC.uAct.value = est.act;
      const d = _v.set(cam.x, 0, cam.z).length(); matH.uniforms.uK.value = smooth(45, 170, d) * lerp(0.22, 0.5, U.uNight.value); haz.visible = matH.uniforms.uK.value > 0.005; haz.scale.x = haz.scale.z = clamp(d / 260, 0.6, 5);
      if (est.tPolvo < 5) { est.tPolvo += dt; const k = Math.min(1, est.tPolvo / 5); matPol.uniforms.uK.value = easeOut(k); matPol.uniforms.uF.value = smooth(0, 0.08, k) * Math.pow(1 - k, 1.4); } else polvo.visible = false;
    },
    dispose() { for (const b of basura) b.dispose?.(); lib.dispose(); },
  };
}
