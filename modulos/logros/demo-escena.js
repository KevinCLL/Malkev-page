/*
  demo-escena.js · El hangar de la demo: la maqueta de la nave en su plataforma, la vitrina en la pared y un mundo al fondo.
  Solo lo usa index.html. En la nave de verdad, la vitrina y la pintura las monta montaje.js.

  const e = await crearEscena(canvas, logros, { margen: () => px que tapa la consola por la derecha });
  e.ver('nave' | 'vitrina');  e.tema();  e.calma(true);  e.dispose();
*/
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { crearMaqueta } from './maqueta.js';
import { crearVitrina } from './vitrina.js';

const RUIDO = `
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<OCT;i++){s+=a*n3(p);p=p*2.03+vec3(7.1,3.7,1.9);a*=.5;}return s;}`;

const css = (k, d) => getComputedStyle(document.documentElement).getPropertyValue(k).trim() || d;
const BLANCO = new THREE.Color('#ffffff');
const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export async function crearEscena(canvas, logros, op = {}) {
  const movil = matchMedia('(pointer: coarse)').matches;
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.localClippingEnabled = true;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .05, 80), liberar = [], usa = (x) => { liberar.push(x); return x; };
  { const pm = new THREE.PMREMGenerator(r), sala = new RoomEnvironment(); s.environment = usa(pm.fromScene(sala, .04)).texture; pm.dispose(); sala.dispose?.(); }

  // colores del tema del HUD: todo lo que brilla en la escena los sigue, con una transición corta
  const acento = new THREE.Color(), brillo = new THREE.Color(), casco = new THREE.Color(), metaA = new THREE.Color(), metaB = new THREE.Color(), metaC = new THREE.Color();
  const leerTema = () => { metaA.set(css('--accent', '#b59bff')); metaB.set(css('--glow', '#7fd6ff')); metaC.set(css('--hull', '#151026')); };
  leerTema(); acento.copy(metaA); brillo.copy(metaB); casco.copy(metaC);

  /* ── cielo: se dibuja una vez en un cubo y luego solo se muestrea ── */
  const cubo = usa(new THREE.WebGLCubeRenderTarget(movil ? 512 : 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  const mCielo = usa(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, defines: { OCT: 6 }, uniforms: { a: { value: acento }, b: { value: brillo } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 a,b;${RUIDO}
      void main(){vec3 v=normalize(d);float banda=exp(-pow(abs(v.y*.86+v.x*.34-.08)*2.6,2.));
      vec3 q=v*2.1+vec3(fbm(v*2.4+4.),fbm(v*2.4+9.),fbm(v*2.4+1.))*1.15;float n=fbm(q),m=fbm(q*2.3+5.),polvo=smoothstep(.42,.72,fbm(v*4.2+2.));
      float gas=pow(smoothstep(.36,.86,n),1.6)*(.25+banda);
      vec3 c=vec3(.0055,.004,.012)+a*gas*.34+b*pow(smoothstep(.5,.9,m),2.)*banda*.16+vec3(1.,.62,.78)*pow(smoothstep(.55,.92,n*m*1.7),2.)*banda*.22;
      c*=1.-polvo*banda*.62;
      gl_FragColor=vec4(c,1.);}` }));
  const eCielo = new THREE.Scene(); eCielo.add(new THREE.Mesh(usa(new THREE.SphereGeometry(10, 48, 32)), mCielo));
  const camCubo = new THREE.CubeCamera(.1, 50, cubo);
  const pintarCielo = () => { const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; camCubo.update(r, eCielo); r.toneMapping = tm; };
  pintarCielo(); s.background = cubo.texture; const pxEstrellas = { value: 1 };
  { const N = movil ? 1500 : 2800, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), tam = new Float32Array(N); let k = 7; const az = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
    for (let i = 0; i < N; i++) {
      const banda = az() < .5, y = banda ? (az() + az() + az() - 1.5) * .34 : az() * 2 - 1, a = az() * 6.2832, c = Math.sqrt(1 - Math.min(1, y * y)), v = new THREE.Vector3(Math.cos(a) * c, y, Math.sin(a) * c); if (banda) v.applyAxisAngle(new THREE.Vector3(0, 0, 1), -.38);
      v.normalize().multiplyScalar(60).toArray(pos, i * 3); const f = az(), l = .25 + .75 * az() ** 3; tam[i] = az() < .03 ? 3.4 : 1.1 + az() * 1.1; col.set([l * (f > .7 ? 1 : .8), l * .88, l * (f > .7 ? .78 : 1)], i * 3);
    }
    const g = usa(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('tam', new THREE.BufferAttribute(tam, 1));
    const m = usa(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: pxEstrellas },
      vertexShader: 'attribute float tam;attribute vec3 color;varying vec3 c;uniform float px;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=tam*px*1.5;}',
      fragmentShader: 'varying vec3 c;void main(){vec2 q=gl_PointCoord-.5;float k=exp(-dot(q,q)*18.);gl_FragColor=vec4(c*k*1.25,1.);}' }));
    const e = new THREE.Points(g, m); e.renderOrder = -5; s.add(e); }

  /* ── un mundo de mar tras el ventanal: superficie y nubes se dibujan una vez en un mapa, y después solo se iluminan ── */
  const sol = new THREE.Vector3(-.62, .42, .55).normalize(), anchoMapa = movil ? 1024 : 2048;
  function hornear(frag) {
    const rt = usa(new THREE.WebGLRenderTarget(anchoMapa, anchoMapa / 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false })); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.anisotropy = 8;
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, defines: { OCT: 6 }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;${RUIDO}void main(){float a=u.x*6.2831853,b=(1.-u.y)*3.14159265;vec3 q=vec3(-cos(a)*sin(b),cos(b),sin(a)*sin(b));${frag}}` });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), e = new THREE.Scene(), tm = r.toneMapping; p.frustumCulled = false; e.add(p); r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.render(e, cam); r.setRenderTarget(null); r.toneMapping = tm;
    m.dispose(); p.geometry.dispose(); return rt.texture;
  }
  const tMar = hornear(`vec3 z=q*1.7+vec3(1.7,.4,2.2);float h=fbm(z+vec3(fbm(z*2.),fbm(z*2.+4.),fbm(z*2.+8.))*.55),tierra=smoothstep(.60,.64,h),orilla=smoothstep(.52,.62,h);
    vec3 c=mix(mix(vec3(.012,.03,.13),vec3(.03,.16,.30),orilla*orilla),mix(vec3(.17,.12,.17),vec3(.40,.32,.40),fbm(q*9.)),tierra);c=mix(c,vec3(.8,.84,1.),smoothstep(.78,.92,abs(q.y)+fbm(q*7.)*.16-.05));gl_FragColor=vec4(c,tierra);`);
  const tNubes = hornear('vec3 w=q*vec3(2.1,3.9,2.1);w+=vec3(fbm(w+3.),fbm(w+7.),fbm(w+1.))*1.1;gl_FragColor=vec4(vec3(smoothstep(.47,.86,fbm(w))*.86),1.);');
  const mMundo = usa(new THREE.ShaderMaterial({ uniforms: { sol: { value: sol }, t: { value: 0 }, mar: { value: tMar }, nubes: { value: tNubes } },
    vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 u;varying vec3 n,v;uniform vec3 sol;uniform float t;uniform sampler2D mar,nubes;
      void main(){vec4 s=texture2D(mar,u);vec3 N=normalize(n),V=normalize(v),c=s.rgb;float nub=texture2D(nubes,vec2(u.x+t*.0011,u.y)).r;
      float l=dot(N,sol),dia=smoothstep(-.12,.34,l);c+=vec3(1.,.9,.78)*pow(max(dot(N,normalize(sol+V)),0.),160.)*(1.-s.a)*(1.-nub)*.45;
      c=mix(c,vec3(.80,.80,.95),nub*.85)*(dia*.86);
      float bor=1.-max(dot(N,V),0.);c+=vec3(.36,.56,1.)*pow(bor,3.4)*(dia*.95+.02);c+=vec3(1.,.42,.26)*pow(bor,2.)*smoothstep(.0,.16,l+.06)*smoothstep(.34,.08,l)*.5;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  const mundo = new THREE.Mesh(usa(new THREE.SphereGeometry(1, 96, 64)), mMundo); mundo.scale.setScalar(5.2); mundo.position.set(5.6, 3.1, -19); mundo.rotation.set(.3, .8, -.34); s.add(mundo);
  const mAire = usa(new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { sol: { value: sol } },
    vertexShader: 'varying vec3 n,v;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'varying vec3 n,v;uniform vec3 sol;void main(){float b=max(dot(-n,v),0.);float k=pow(smoothstep(0.,.42,b),2.6)*smoothstep(-.35,.5,dot(n,sol));gl_FragColor=vec4(vec3(.32,.5,1.)*k*.85,1.);}' }));
  const aire = new THREE.Mesh(mundo.geometry, mAire); aire.scale.setScalar(1.09); mundo.add(aire);

  /* ── suelo y plataforma ── */
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = usa(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const tSuelo = lienzo(1024, 1024, (g, W) => {
    g.fillStyle = '#0c0818'; g.fillRect(0, 0, W, W); g.strokeStyle = 'rgba(190,170,255,.16)'; g.lineWidth = 2;
    for (let i = 0; i <= 16; i++) { const p = (i / 16) * W; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, W); g.moveTo(0, p); g.lineTo(W, p); g.stroke(); }
    g.fillStyle = 'rgba(200,180,255,.05)'; for (let i = 0; i < 60; i++) { const a = Math.sin(i * 91.7) * 9999, b = Math.sin(i * 37.3) * 9999; g.fillRect(Math.floor((a - Math.floor(a)) * 16) * 64 + 2, Math.floor((b - Math.floor(b)) * 16) * 64 + 2, 60, 60); }
  });
  const tBorde = lienzo(512, 512, (g, W) => { const d = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); d.addColorStop(0, '#fff'); d.addColorStop(.45, '#bbb'); d.addColorStop(1, '#000'); g.fillStyle = d; g.fillRect(0, 0, W, W); }); tBorde.colorSpace = THREE.NoColorSpace;
  const tHalo = lienzo(256, 256, (g, W) => { const d = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); d.addColorStop(0, 'rgba(255,255,255,.95)'); d.addColorStop(.25, 'rgba(255,255,255,.42)'); d.addColorStop(.6, 'rgba(255,255,255,.09)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, W, W); });
  const suelo = new THREE.Mesh(usa(new THREE.CircleGeometry(6.4, 96)), usa(new THREE.MeshStandardMaterial({ map: tSuelo, alphaMap: tBorde, transparent: true, roughness: .42, metalness: .55, envMapIntensity: .5 }))); suelo.rotation.x = -Math.PI / 2; suelo.renderOrder = -2; s.add(suelo);

  const luces = usa(new THREE.MeshBasicMaterial({ toneMapped: false })), finas = usa(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: .55 }));
  const metal = usa(new THREE.MeshStandardMaterial({ color: 0x2a2342, roughness: .56, metalness: .62, envMapIntensity: .8 }));
  const plataforma = new THREE.Group(); s.add(plataforma);
  const tor = (radio, tubo, mat, y) => { const m = new THREE.Mesh(usa(new THREE.TorusGeometry(radio, tubo, 8, 160)), mat); m.rotation.x = Math.PI / 2; m.position.y = y; plataforma.add(m); return m; };
  { const g = usa(new THREE.CylinderGeometry(.98, 1.1, .1, 128)), b = new THREE.Mesh(g, metal); b.position.y = .05; const g2 = usa(new THREE.CylinderGeometry(.74, .78, .03, 96)), c = new THREE.Mesh(g2, metal); c.position.y = .115; plataforma.add(b, c); }
  tor(1.0, .007, luces, .1); tor(.76, .0045, luces, .131); tor(.5, .0022, finas, .132); tor(.3, .0022, finas, .132);
  const marcas = new THREE.InstancedMesh(usa(new THREE.BoxGeometry(1, 1, 1)), finas, 72), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, L = i % 6 ? .035 : .085, R = .9 - L / 2; mt.compose(new THREE.Vector3(Math.sin(a) * R, .102, Math.cos(a) * R), q.setFromAxisAngle(Y, a), new THREE.Vector3(.005, .003, L)); marcas.setMatrixAt(i, mt); } plataforma.add(marcas);
  const mHaz = usa(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: acento }, t: { value: 0 } },
    vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 w=modelViewMatrix*vec4(position,1.);v=normalize(-w.xyz);gl_Position=projectionMatrix*w;}',
    fragmentShader: 'varying vec2 u;varying vec3 n,v;uniform vec3 c;uniform float t;void main(){float b=pow(1.-abs(dot(n,v)),1.4),k=pow(1.-u.y,1.7);float l=.72+.28*sin((u.y*46.-t*2.2)*6.2832*.5);gl_FragColor=vec4(c*(k*(.16+.5*b)*l*.62),1.);}' }));
  const haz = new THREE.Mesh(usa(new THREE.CylinderGeometry(1.02, .74, 1.05, 96, 1, true)), mHaz); haz.position.y = .13 + .525; haz.renderOrder = 4; plataforma.add(haz);
  const mBarrido = usa(new THREE.MeshBasicMaterial({ transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const barrido = new THREE.Mesh(usa(new THREE.TorusGeometry(1, .0035, 6, 128)), mBarrido); barrido.rotation.x = Math.PI / 2; plataforma.add(barrido);
  const mHalo = usa(new THREE.MeshBasicMaterial({ map: tHalo, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const charco = new THREE.Mesh(usa(new THREE.PlaneGeometry(5.4, 5.4)), mHalo); charco.rotation.x = -Math.PI / 2; charco.position.y = .004; charco.renderOrder = -1; s.add(charco);

  /* ── la nave: dos maquetas, para que la pintura nueva entre barriendo el casco de proa a popa ── */
  const E = .118, soporte = new THREE.Group(); soporte.position.y = .74; s.add(soporte);
  const paletaDe = () => logros.hangar.equipped('casco')?.paleta;
  const nueva = () => { const m = crearMaqueta(THREE, { escala: E, detalle: movil ? .8 : 1, brillo: .05, paleta: paletaDe() }), plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e4); m.group.position.z = .15 * E; m.group.traverse((o) => { if (o.material) o.material.clippingPlanes = [plano]; }); soporte.add(m.group); return { m, plano }; };
  let A = nueva(), B = nueva(); B.m.group.visible = false;
  const mAnillo = usa(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
  const anillo = new THREE.Mesh(usa(new THREE.TorusGeometry(.3, .004, 8, 96)), mAnillo); anillo.visible = false; soporte.add(anillo);
  let cambio = null;
  function pintar(paleta) {
    if (!paleta) return;
    if (cambio) rematar();
    B.m.pintar(paleta); B.m.group.visible = true;
    if (calma) { cambio = { u: 1 }; rematar(); return; }
    cambio = { u: 0 }; anillo.visible = true; mAnillo.color.set(paleta.franja || '#ffffff').lerp(new THREE.Color('#ffffff'), .25).multiplyScalar(2);
  }
  function rematar() { [A, B] = [B, A]; A.plano.constant = 1e4; A.plano.normal.set(0, 0, 1); B.plano.constant = 1e4; B.m.group.visible = false; anillo.visible = false; cambio = null; }
  const eje = new THREE.Vector3(), punto = new THREE.Vector3(), qs = new THREE.Quaternion();
  function barrer(dt) {
    cambio.u += dt / 1.5; const z = (-6.4 + suave(cambio.u) * 15.6) * E;   // proa (−Z) → popa, con la llama incluida
    soporte.updateWorldMatrix(true, false); eje.set(0, 0, -1).applyQuaternion(soporte.getWorldQuaternion(qs)); punto.set(0, 0, z).applyMatrix4(soporte.matrixWorld);
    B.plano.setFromNormalAndCoplanarPoint(eje, punto); A.plano.setFromNormalAndCoplanarPoint(eje.clone().negate(), punto);
    anillo.position.z = z; mAnillo.opacity = Math.sin(Math.min(1, cambio.u) * Math.PI) * .9;
    if (cambio.u >= 1) rematar();
  }

  /* ── pared con la vitrina ── */
  const rincon = new THREE.Group(); rincon.position.set(-5.2, 0, .4); rincon.rotation.y = 1.02; s.add(rincon);
  const tPared = lienzo(1024, 1024, (g, W, H) => {
    g.fillStyle = '#4b4268'; g.fillRect(0, 0, W, H); const p = g.createLinearGradient(0, 0, 0, H); p.addColorStop(0, 'rgba(0,0,0,.5)'); p.addColorStop(.35, 'rgba(0,0,0,0)'); p.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = p; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(8,5,18,.85)'; g.lineWidth = 5; for (const x of [150, 874]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (const y of [170, 800]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 2; for (const x of [154, 878]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (const y of [174, 804]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = 'rgba(10,6,22,.8)'; for (const x of [40, 120, 180, 512, 846, 904, 984]) for (const y of [40, 140, 200, 770, 830, 984]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  });
  { const m = usa(new THREE.MeshStandardMaterial({ map: tPared, roughness: .5, metalness: .6, envMapIntensity: .7 })), w = new THREE.Mesh(usa(new THREE.BoxGeometry(2.7, 2.7, .12)), m); w.position.set(0, 1.2, -.07); rincon.add(w);
    const g = usa(new THREE.BoxGeometry(1, 1, 1)); for (const x of [-1.24, 1.24]) { const l = new THREE.Mesh(g, luces); l.scale.set(.018, 2.3, .02); l.position.set(x, 1.24, 0); rincon.add(l); } }
  const vitrina = crearVitrina(THREE, logros, { detalle: movil ? .7 : 1 }); vitrina.group.position.set(0, 1.36, .01); rincon.add(vitrina.group);
  const haloPared = new THREE.Mesh(usa(new THREE.PlaneGeometry(3.6, 2.4)), usa(new THREE.MeshBasicMaterial({ map: tHalo, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))); haloPared.position.set(0, 1.3, .004); rincon.add(haloPared);

  /* ── luces ── */
  const clave = new THREE.DirectionalLight(0xfff0e2, 2.5); clave.position.set(-2.4, 3.2, 3.4); const contra = new THREE.DirectionalLight(0xffffff, 2.2); contra.position.set(2.8, 1.6, -3.2);
  const pie = new THREE.PointLight(0xffffff, 1.1, 4, 1.6); pie.position.set(0, .42, 0); const foco = new THREE.PointLight(0xe8dcff, 5, 6, 1.8); foco.position.set(-3.6, 2.4, 1.5);
  s.add(clave, contra, pie, foco, new THREE.HemisphereLight(0x8f7bff, 0x100820, .35));

  const teñir = () => {
    luces.color.copy(acento).multiplyScalar(1.5); finas.color.copy(acento); mBarrido.color.copy(brillo); mHalo.color.copy(acento); haloPared.material.color.copy(acento); contra.color.copy(acento).lerp(brillo, .35); pie.color.copy(acento);
    suelo.material.color.copy(casco).lerp(BLANCO, .72); metal.color.copy(casco).lerp(acento, .1);
  };
  teñir();

  /* ── cámara ── */
  let libre = 1; const angosta = () => libre < 1.05;   // proporción de la parte del lienzo que queda a la vista
  const POSES = {
    nave: () => (angosta() ? { p: [.05, 1.32, 4.15], m: [0, .52, 0] } : { p: [.22, 1.2, 3.5], m: [0, .6, 0] }),
    // a la distancia justa para que quepa entera en lo que deja libre la consola
    vitrina: () => { const k = 2 * Math.tan((cam.fov * Math.PI) / 360), d = Math.max(1.72 / k, 1.86 / (k * libre)), y = angosta() ? 1.17 : 1.09, n = new THREE.Vector3(0, y + .1, d).applyMatrix4(rincon.matrixWorld), c = new THREE.Vector3(0, y, 0).applyMatrix4(rincon.matrixWorld); return { p: n.toArray(), m: c.toArray() }; },
  };
  rincon.updateMatrixWorld(true);
  let pose = 'nave', calma = !!op.calma; const cp = new THREE.Vector3(), cm = new THREE.Vector3(), dp = new THREE.Vector3(), dm = new THREE.Vector3();
  { const k = POSES.nave(); cp.fromArray(k.p); cm.fromArray(k.m); }
  let W = 1, H = 1;
  function medir() {
    const b = canvas.getBoundingClientRect(); W = Math.max(1, Math.round(b.width)); H = Math.max(1, Math.round(b.height));
    r.setPixelRatio(Math.min(devicePixelRatio || 1, movil ? 1.6 : 1.75, Math.max(1, Math.sqrt(3.6e6 / (W * H))))); r.setSize(W, H, false); pxEstrellas.value = r.getPixelRatio();   // en pantallas grandes, fluidez antes que píxeles
    const m = Math.min(W * .6, op.margen?.() || 0); libre = (W - m) / H; cam.fov = angosta() ? 38 : 34; cam.aspect = W / H;
    if (m) cam.setViewOffset(W, H, m / 2, 0, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(medir); ro.observe(canvas); medir();

  // arrastrar gira la nave; al soltar sigue un poco por inercia
  let giro = .62, vel = 0, arrastre = null; const raton = { x: 0, y: 0, sx: 0, sy: 0 };
  const abajo = (e) => { if (e.button) return; arrastre = { x: e.clientX, id: e.pointerId }; canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; };
  const mueve = (e) => { raton.x = (e.clientX / innerWidth) * 2 - 1; raton.y = (e.clientY / innerHeight) * 2 - 1; if (arrastre && e.pointerId === arrastre.id) { const d = e.clientX - arrastre.x; arrastre.x = e.clientX; giro += d * .007; vel = d * .3; } };
  const suelta = () => { arrastre = null; canvas.style.cursor = ''; };
  canvas.addEventListener('pointerdown', abajo); addEventListener('pointermove', mueve); addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta);

  /* ── bucle ── */
  const reloj = new THREE.Clock(); let t = 0, vivo = true, raf = 0, salta = 0, cieloA = acento.getHex();
  function cuadro() {
    if (!vivo) return; raf = requestAnimationFrame(cuadro);
    if (document.hidden) { reloj.getDelta(); return; }
    if (op.lento?.() && (salta = (salta + 1) % 4)) return;   // con el tablero delante basta con un fotograma de cada cuatro
    const dt = Math.min(.05, reloj.getDelta()); t += dt;
    const k = 1 - Math.exp(-dt * 3.4); acento.lerp(metaA, k); brillo.lerp(metaB, k); casco.lerp(metaC, k); teñir();
    const hex = metaA.getHex(); if (hex !== cieloA && Math.abs(acento.r - metaA.r) + Math.abs(acento.g - metaA.g) + Math.abs(acento.b - metaA.b) < .02) { cieloA = hex; pintarCielo(); }
    if (!arrastre) { giro += (calma ? 0 : .16 + vel) * dt; vel *= Math.exp(-dt * 2.6); }
    soporte.rotation.set(calma ? .1 : .1 + Math.sin(t * .5) * .03, giro, calma ? 0 : Math.sin(t * .37) * .05); soporte.position.y = .74 + (calma ? 0 : Math.sin(t * .8) * .014);
    A.m.update(t); if (cambio) { B.m.update(t); barrer(dt); }
    { const u = (t * .22) % 1; barrido.position.y = .16 + u * .95; barrido.scale.setScalar(.76 + u * .24); mBarrido.opacity = calma ? 0 : Math.sin(u * Math.PI) * .5; }
    mHaz.uniforms.t.value = calma ? 0 : t; mHalo.opacity = .42 + Math.sin(t * .86) * .06; mMundo.uniforms.t.value = t; mundo.rotation.y = .8 + t * .006;
    vitrina.update(t);
    const P = POSES[pose](); dp.fromArray(P.p); dm.fromArray(P.m); const kc = calma ? 1 : 1 - Math.exp(-dt * 2.4); cp.lerp(dp, kc); cm.lerp(dm, kc);
    raton.sx += (raton.x - raton.sx) * .05; raton.sy += (raton.y - raton.sy) * .05; const par = calma || movil ? 0 : pose === 'nave' ? .16 : .07;
    cam.position.set(cp.x + raton.sx * par, cp.y - raton.sy * par * .5, cp.z); cam.lookAt(cm);
    r.render(s, cam);
  }
  const off = logros.onEquip(({ slot, item }) => { if (slot === 'casco') pintar(item.paleta); });
  await r.compileAsync?.(s, cam).catch(() => {});
  cuadro();

  return {
    renderer: r, get pose() { return pose; },
    ver(p) { if (POSES[p]) pose = p; return pose; },
    tema: leerTema,
    calma(v) { calma = !!v; },
    medir,
    dispose() {
      vivo = false; cancelAnimationFrame(raf); off(); ro.disconnect(); removeEventListener('pointermove', mueve); removeEventListener('pointerup', suelta); removeEventListener('pointercancel', suelta);
      A.m.dispose(); B.m.dispose(); vitrina.dispose(); liberar.forEach((x) => x.dispose?.()); r.dispose();
    },
  };
}
export default crearEscena;
