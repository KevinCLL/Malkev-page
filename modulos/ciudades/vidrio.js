// Vidrio de invernadero: miles de paños en una malla y un programa. Casi no se ve de frente, brilla al sesgo, refleja las costillas y guarda polvo y vaho en las esquinas.
//   const v = crearVidrio(S, { rayas });  v.pano(a, b, c, d, { suelo });  S.propio(v.malla(), { zona });
import * as THREE from 'three';
import { V } from './comun/formas.js';
import { ruidoComun, azarDe } from './comun/texturas.js';

const VERT = /* glsl */`attribute vec4 aU; attribute vec2 aM; varying vec3 vP,vN; varying vec4 vU; varying vec2 vM; void main(){ vP=position; vN=normal; vU=aU; vM=aM; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`;
const FRAG = (glsl, rayas) => /* glsl */`
varying vec3 vP,vN; varying vec4 vU; varying vec2 vM; uniform sampler2D uRuido; uniform vec3 uAlto,uBajo,uHierro,uTinte; uniform float uVaho,uFilo,uSoleado;
${glsl}
${rayas}
void main(){ vec3 W=normalize(uCam-vP),N=normalize(vN); float c=dot(N,W),d=distance(uCam,vP); if(c<0.0){ N=-N; c=-c; } float F=1.0-c; F*=F*F*F*F; F=0.035+0.72*F; vec3 R=reflect(-W,N); float suelo=step(0.5,vM.y);
  // lo que refleja: la calle con sus luces tibias por abajo, el cielo negro y las costillas por arriba
  vec3 env=mix(uBajo,uAlto,smoothstep(-0.35,0.45,R.y)); 
#ifdef CON_RAYAS
  if(suelo>0.5){ vec2 k=costillas(vP,normalize(R+vec3(0.0,0.02,0.0)),0.0012); env=mix(env,uHierro,k.x*0.85); env=mix(env,uBajo,k.y); }
#endif
  float sol=uGrupos.y; vec3 brillo=vec3(0.0); float s1=max(2.0*(1.0-dot(R,uSolDir)),0.0); brillo=uSolColor*sol*(exp(-s1*6500.0)*11.0+exp(-s1*420.0)*0.55+exp(-s1*46.0)*0.07)*uSoleado*uSoleado;
  // en el canto, el multimuestreo lee fuera del paño: sin acotar la uv, el polvo se dispara y sale una raya blanca
  vec2 e=max(min(vU.xy,1.0-vU.xy),0.0)*vU.zw; float borde=min(e.x,e.y); vec4 n=texture2D(uRuido,vP.xz*0.17+vP.y*0.23+vM.x),m=texture2D(uRuido,vec2(vU.x*vU.z,vU.y*vU.w)*0.61+vM.x*7.0); vec4 g=texture2D(uRuido,vec2(vU.x*vU.z*0.83+vM.x*3.0,vU.y*vU.w*0.045+vM.x)); float polvo=exp(-borde*mix(6.0,9.0,suelo)*uFilo)*(0.25+0.9*n.r)+0.020*m.r*m.r+0.055*g.r*g.r*g.r*(1.0-suelo); polvo*=mix(1.0,0.75,suelo); float va=smoothstep(0.55,0.0,vU.y+0.30*(g.r-0.5)); polvo+=uVaho*va*va*(0.55+0.45*n.r)*(1.0-suelo);
  // huellas y roces en el vidrio que se pisa
  polvo+=suelo*0.045*smoothstep(0.60,0.85,texture2D(uRuido,vP.xz*0.9+0.3).r); float cerca=smoothstep(0.4,2.0,d);
  float atras=max(dot(-W,uSolDir),0.0); atras*=atras; vec3 luz=uSolColor*sol*uSoleado*(0.10+0.55*atras*atras)+uAmbCielo*0.5+luzViva(vP,N)*0.5+linterna(vP,N)*0.4;
#ifdef CON_RAYAS
  if(suelo>0.5) luz*=0.35+0.65*solCalle(vP);
#endif
  float a=clamp(F*0.9+polvo*0.55,0.0,0.9)*cerca; vec3 col=env*F+luz*polvo*uTinte*0.5+brillo*(0.35+0.65*F); col+=uTinte*0.006; gl_FragColor=vec4(clamp(niebla(col,vP)*cerca,0.0,48.0),a); }`;

export function crearVidrio(S, { rayas = null, uniforms = {}, alto = '#0a0a18', bajo = '#7a5c62', hierro = '#6f8a7c', tinte = '#dfeee6', vaho = 0, filo = 1, soleado = 1, orden = 12 } = {}) {
  const P = [], N = [], U = [], Q = [], I = [], az = azarDe('vidrio'), n = V(), t = V();
  const vert = (p, m, u, v, w, h, s, su) => { P.push(p.x, p.y, p.z); N.push(m.x, m.y, m.z); U.push(u, v, w, h); Q.push(s, su); return P.length / 3 - 1; };
  const v = {
    /** Un paño de cuatro esquinas (dos abajo, dos arriba). Cada uno va un pelo torcido, y por eso brillan de uno en uno.
     *  `trozo` = [u0, v0, u1, v1, ancho, alto, semilla] si es parte de un cristal mayor: así el polvo se junta solo donde hay hierro. Con un corte que no es recto, las cuatro esquinas por su orden: [ua, va, ub, vb, uc, vc, ud, vd, ancho, alto, semilla]. */
    pano(a, b, c, d, { suelo = 0, tuerce = 0.012, trozo = null } = {}) { n.crossVectors(t.subVectors(b, a).clone(), V().subVectors(d, a)).normalize(); const m = n.clone().add(V(az() - 0.5, az() - 0.5, az() - 0.5).multiplyScalar(tuerce * 2)).normalize(), azar = az(), q = trozo || [0, 0, 1, 1, a.distanceTo(b), a.distanceTo(d), azar], [ua, va, ub, vb, uc, vc, ud, vd, w, h, s] = q.length > 7 ? q : [q[0], q[1], q[2], q[1], q[2], q[3], q[0], q[3], q[4], q[5], q[6]], i = vert(a, m, ua, va, w, h, s, suelo), j = vert(b, m, ub, vb, w, h, s, suelo), k = vert(c, m, uc, vc, w, h, s, suelo), l = vert(d, m, ud, vd, w, h, s, suelo); I.push(i, j, k, i, k, l); },
    /** Una geometría cualquiera, sin polvo en las esquinas. */
    geo(g, { suelo = 0 } = {}) { const o = P.length / 3, p = g.attributes.position, q = g.attributes.normal, s = az(); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); U.push(0.5, 0.5, 4, 4); Q.push(s, suelo); } for (const i of g.index.array) I.push(i + o); },
    malla() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 4)); g.setAttribute('aM', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); const C = (h) => ({ value: new THREE.Color(h) }), u = { ...S.uniformes, ...uniforms, uRuido: { value: ruidoComun() }, uAlto: C(alto), uBajo: C(bajo), uHierro: C(hierro), uTinte: C(tinte), uVaho: { value: vaho }, uFilo: { value: filo }, uSoleado: { value: soleado } };
      const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG(S.glsl, rayas || ''), uniforms: u, defines: rayas ? { CON_RAYAS: 1 } : {}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); o.name = 'vidrio'; o.renderOrder = orden; v.uniformes = u; return o; },
  }; return v;
}
