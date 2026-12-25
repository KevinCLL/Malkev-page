// Busca cuadros negros mientras la nave se pinta. `npm run cuadros` lo mete en la página antes que nada (addInitScript).
//
//   1. Píxeles rotos (NaN o infinito) en cualquier destino de coma flotante. Uno solo basta: el resplandor lo reparte y la
//      imagen sale con un cuadrado negro.
//   2. Bloques de la imagen final que pasan a negro de un fotograma a otro, vengan de donde vengan.
//
// De cada hallazgo apunta dónde estaba la cámara y guarda la imagen de ese fotograma y la del anterior. Con un píxel roto,
// vuelve a pintar lo mismo en el acto y mira tras cada dibujo hasta dar con el sombreador que lo pinta.
//
// `estricto`: para buscarlos sin tarjeta gráfica. Dibujando por software, `pow` de un negativo o `normalize` de un vector
// nulo dan un número cualquiera y no pasa nada; así dan lo mismo que en una tarjeta.
export function ojo({ estricto = false } = {}) {
  if (window.__ojo) return;
  const CX = 64, CY = 32, BLOQUE = 8, ANILLO = 6, FOTOS = 40;
  const FLOTANTES = { 0x881a: 'RGBA16F', 0x8814: 'RGBA32F', 0x8c3a: 'R11G11B10F', 0x822d: 'R16F', 0x822f: 'RG16F', 0x822e: 'R32F', 0x8230: 'RG32F', 0x881b: 'RGB16F' };
  const GL = WebGL2RenderingContext.prototype;
  const O = {}; // las funciones de verdad, para que mirar no cuente como pintar
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'bindFramebuffer', 'blitFramebuffer', 'texImage2D', 'texStorage2D', 'framebufferTexture2D', 'framebufferRenderbuffer', 'renderbufferStorageMultisample', 'renderbufferStorage', 'activeTexture', 'bindTexture', 'deleteTexture']) O[n] = GL[n];

  const ctx = new Map();
  const S = (window.__ojo = { activo: false, cuadro: 0, revisados: 0, rotos: [], negros: [], culpables: [], fotos: 0 });
  const de = (gl) => {
    let c = ctx.get(gl);
    if (!c) ctx.set(gl, (c = { gl, tex: new Map(), fbo: new Map(), rb: new Map(), dibujo: null, n: 0, pantalla: false, trabajos: [], buzones: [], anillo: null, inspeccion: false }));
    return c;
  };

  /* ---------- qué destinos hay y en cuáles se ha pintado ---------- */
  const envolver = (n, f) => { GL[n] = function (...a) { const r = O[n].apply(this, a); f(this, a); return r; }; };
  const quien = () => (new Error().stack || '').split('\n').slice(3).map((l) => l.match(/([^/\s(]+\.js)(?:\?[^:]*)?:(\d+)/)).filter((m) => m && !/^(three\.module|ojo)/.test(m[1])).slice(0, 4).map((m) => `${m[1]}:${m[2]}`).join(' < ');
  const nuevaTextura = (gl, formato, w, h) => {
    const t = gl.getParameter(gl.TEXTURE_BINDING_2D); if (!t) return;
    const c = de(gl); if (FLOTANTES[formato]) c.tex.set(t, { formato: FLOTANTES[formato], w, h, quien: c.tex.get(t)?.quien ?? quien() }); else c.tex.delete(t);
  };
  Error.stackTraceLimit = 40;
  envolver('texImage2D', (gl, a) => { if (a[0] === gl.TEXTURE_2D && a[1] === 0 && a.length >= 9) nuevaTextura(gl, a[2], a[3], a[4]); });
  envolver('texStorage2D', (gl, a) => { if (a[0] === gl.TEXTURE_2D) nuevaTextura(gl, a[2], a[3], a[4]); });
  envolver('deleteTexture', (gl, a) => { de(gl).tex.delete(a[0]); });
  const fboDe = (gl, obj) => gl.getParameter(obj === gl.READ_FRAMEBUFFER ? gl.READ_FRAMEBUFFER_BINDING : gl.DRAW_FRAMEBUFFER_BINDING);
  envolver('framebufferTexture2D', (gl, a) => {
    if (a[1] < gl.COLOR_ATTACHMENT0 || a[1] > gl.COLOR_ATTACHMENT15) return;
    const c = de(gl), f = fboDe(gl, a[0]), i = c.fbo.get(f) ?? {}; i[a[1]] = a[4] === 0 && a[2] === gl.TEXTURE_2D ? { t: a[3] } : {}; c.fbo.set(f, i);
  });
  const nuevoRb = (gl, muestras, formato, w, h) => { const r = gl.getParameter(gl.RENDERBUFFER_BINDING); if (r) de(gl).rb.set(r, { muestras, formato, w, h }); };
  envolver('renderbufferStorageMultisample', (gl, a) => nuevoRb(gl, a[1], a[2], a[3], a[4]));
  envolver('renderbufferStorage', (gl, a) => nuevoRb(gl, 0, a[1], a[2], a[3]));
  envolver('framebufferRenderbuffer', (gl, a) => {
    if (a[1] < gl.COLOR_ATTACHMENT0 || a[1] > gl.COLOR_ATTACHMENT15) return;
    const c = de(gl), f = fboDe(gl, a[0]), i = c.fbo.get(f) ?? {}; i[a[1]] = { r: a[3] }; c.fbo.set(f, i);
  });
  envolver('bindFramebuffer', (gl, a) => { if (a[0] !== gl.READ_FRAMEBUFFER) de(gl).dibujo = a[1]; });
  const pintado = (gl) => {
    const c = de(gl); c.n++;
    if (!c.dibujo) c.pantalla = true; else if (c.inspeccion && c.fbo.has(c.dibujo)) inspeccionar(c, c.fbo.get(c.dibujo));
  };
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'blitFramebuffer']) envolver(n, pintado);

  /* ---------- las cuentas, como en una tarjeta de verdad ---------- */
  // Lo que hace Direct3D detrás de Chrome: pow es exp( b * log( a ) ), salvo con un exponente entero escrito a mano, que son
  // multiplicaciones; atan( 0, 0 ) lo cubre el propio navegador.
  if (estricto) {
    const EJES = ['x', 'y', 'z', 'w'], T = ['vec2', 'vec3', 'vec4'], rep = (t, i, f) => `${t}(${EJES.slice(0, i + 2).map(f).join(',')})`;
    const una = (n) => T.map((t, i) => `highp ${t} ${n}(highp ${t} a){return ${rep(t, i, (e) => `${n}(a.${e})`)};}`).join('\n'), dos = (n) => T.map((t, i) => `highp ${t} ${n}(highp ${t} a,highp ${t} b){return ${rep(t, i, (e) => `${n}(a.${e},b.${e})`)};}`).join('\n');
    const CABECERA = `uniform highp float ojoCero;
highp float ojoNan(){return ojoCero/ojoCero;}
highp float ojoInf(){return 1.0/ojoCero;}
highp float ojoPow(highp float a,highp float b){return a<0.0?ojoNan():a==0.0?(b>0.0?0.0:b==0.0?ojoNan():ojoInf()):pow(a,b);}
${dos('ojoPow')}
highp float ojoSqrt(highp float a){return a<0.0?ojoNan():sqrt(a);}
${una('ojoSqrt')}
highp float ojoInvSqrt(highp float a){return a<0.0?ojoNan():a==0.0?ojoInf():inversesqrt(a);}
${una('ojoInvSqrt')}
highp float ojoLog(highp float a){return a<0.0?ojoNan():a==0.0?-ojoInf():log(a);}
${una('ojoLog')}
highp float ojoLog2(highp float a){return a<0.0?ojoNan():a==0.0?-ojoInf():log2(a);}
${una('ojoLog2')}
highp float ojoAcos(highp float a){return abs(a)>1.0?ojoNan():acos(a);}
${una('ojoAcos')}
highp float ojoAsin(highp float a){return abs(a)>1.0?ojoNan():asin(a);}
${una('ojoAsin')}
${['float', ...T].map((t) => `highp ${t} ojoNormal(highp ${t} a){return dot(a,a)==0.0?${t}(ojoNan()):normalize(a);}`).join('\n')}
#define sqrt ojoSqrt
#define inversesqrt ojoInvSqrt
#define log ojoLog
#define log2 ojoLog2
#define acos ojoAcos
#define asin ojoAsin
#define normalize ojoNormal`;
    const ENTERO = /^\s*(?:vec[234]\s*\(\s*)?[2-9](?:\.0*)?\s*\)?\s*$/;
    /** Cambia cada pow( a, b ) por ojoPow( a, b ), menos los de exponente entero. */
    const potencias = (t) => t.replace(/\bpow\s*\(/g, (m, i) => {
      let n = 0, coma = -1, j = i + m.length - 1;
      for (; j < t.length; j++) { const c = t[j]; if (c === '(') n++; else if (c === ')') { if (--n === 0) break; } else if (c === ',' && n === 1 && coma < 0) coma = j; }
      return coma > 0 && ENTERO.test(t.slice(coma + 1, j)) ? m : 'ojoPow(';
    });
    const { shaderSource } = GL;
    GL.shaderSource = function (s, t) {
      if (/^\s*#version 300 es/.test(t)) { const l = potencias(t).split('\n'); let i = 0; l.forEach((x, k) => { if (/^\s*#(version|extension)/.test(x)) i = k; }); l.splice(i + 1, 0, CABECERA); t = l.join('\n'); }
      return shaderSource.call(this, s, t);
    };
  }

  /* ---------- mirar sin dejar huella ---------- */
  const VS = '#version 300 es\nvoid main(){ gl_Position = vec4( vec2( ( gl_VertexID << 1 ) & 2, gl_VertexID & 2 ) * 2. - 1., 0., 1. ); }';
  // Los bucles empiezan en uCero, que siempre vale 0: así Direct3D no los despliega y compila en un momento.
  const FS_ROTOS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uT; uniform ivec2 uTam; uniform int uCero; out vec4 sal;
void main(){
  ivec2 c = ivec2( gl_FragCoord.xy ), a = c * uTam / ivec2( ${CX}, ${CY} ), b = max( ( c + 1 ) * uTam / ivec2( ${CX}, ${CY} ), a + 1 );
  vec4 s = vec4( 0. );
  for ( int y = a.y + uCero; y < b.y; y ++ ) for ( int x = a.x + uCero; x < b.x; x ++ ) {
    vec4 t = texelFetch( uT, ivec2( x, y ), 0 ); uvec4 u = floatBitsToUint( t );
    bvec4 raro = equal( u & 0x7f800000u, uvec4( 0x7f800000u ) ), man = notEqual( u & 0x007fffffu, uvec4( 0u ) );
    if ( any( raro ) ) { if ( any( bvec4( raro.x && man.x, raro.y && man.y, raro.z && man.z, raro.w && man.w ) ) ) s.x = 1.; else s.y = 1.; }
    else { if ( min( t.x, min( t.y, t.z ) ) < - .001 ) s.z = 1.; s.w = max( s.w, clamp( log2( max( t.x, max( t.y, t.z ) ) + 1. ) / 16., 0., 1. ) ); }
  }
  sal = s;
}`;
  const FS_BLOQUES = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uT; uniform ivec2 uTam; uniform int uCero; out vec4 sal;
void main(){
  ivec2 a = ivec2( gl_FragCoord.xy ) * ${BLOQUE}; float mx = 0., n = 0., m = 0., c = 0.;
  for ( int y = uCero; y < ${BLOQUE}; y ++ ) for ( int x = uCero; x < ${BLOQUE}; x ++ ) {
    ivec2 p = a + ivec2( x, y ); if ( p.x >= uTam.x || p.y >= uTam.y ) continue;
    vec3 t = texelFetch( uT, p, 0 ).rgb; float l = max( t.r, max( t.g, t.b ) ); mx = max( mx, l ); m += l; n += step( l, .0045 ); c += 1.;
  }
  sal = vec4( mx, n / max( c, 1. ), m / max( c, 1. ), 1. );
}`;
  const programa = (gl, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('ojo: ' + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' '));
    return { p, u: Object.fromEntries(['uT', 'uTam', 'uCero'].map((n) => [n, gl.getUniformLocation(p, n)])) };
  };
  const conEstado = (gl, fn) => {
    const g = (x) => gl.getParameter(x), act = g(gl.ACTIVE_TEXTURE); O.activeTexture.call(gl, gl.TEXTURE0);
    const prog = g(gl.CURRENT_PROGRAM), vao = g(gl.VERTEX_ARRAY_BINDING), tex = g(gl.TEXTURE_BINDING_2D), fd = g(gl.DRAW_FRAMEBUFFER_BINDING), fl = g(gl.READ_FRAMEBUFFER_BINDING), vp = g(gl.VIEWPORT), cm = g(gl.COLOR_WRITEMASK), pbo = g(gl.PIXEL_PACK_BUFFER_BINDING), sam = g(gl.SAMPLER_BINDING);
    const caps = [gl.BLEND, gl.DEPTH_TEST, gl.STENCIL_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.RASTERIZER_DISCARD, gl.SAMPLE_ALPHA_TO_COVERAGE].filter((k) => gl.isEnabled(k));
    caps.forEach((k) => gl.disable(k)); gl.colorMask(true, true, true, true); gl.bindVertexArray(null); gl.bindSampler(0, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    try { return fn(); } finally {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); O.bindFramebuffer.call(gl, gl.DRAW_FRAMEBUFFER, fd); O.bindFramebuffer.call(gl, gl.READ_FRAMEBUFFER, fl);
      gl.useProgram(prog); gl.bindVertexArray(vao); O.bindTexture.call(gl, gl.TEXTURE_2D, tex); gl.bindSampler(0, sam); O.activeTexture.call(gl, act);
      gl.viewport(...vp); gl.colorMask(...cm); caps.forEach((k) => gl.enable(k));
    }
  };
  const lienzo = (gl, formato, w, h) => {
    const t = gl.createTexture(), f = gl.createFramebuffer(); O.bindTexture.call(gl, gl.TEXTURE_2D, t); O.texStorage2D.call(gl, gl.TEXTURE_2D, 1, formato, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    O.bindFramebuffer.call(gl, gl.FRAMEBUFFER, f); O.framebufferTexture2D.call(gl, gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const soltar = (gl, l) => { if (l) { O.deleteTexture.call(gl, l.t); gl.deleteFramebuffer(l.f); } };
  const pase = (gl, prog, textura, w, h, destino, vw, vh) => {
    O.bindFramebuffer.call(gl, gl.FRAMEBUFFER, destino.f); gl.useProgram(prog.p); O.bindTexture.call(gl, gl.TEXTURE_2D, textura);
    gl.uniform1i(prog.u.uT, 0); gl.uniform1i(prog.u.uCero, 0); gl.uniform2i(prog.u.uTam, w, h);
    gl.viewport(0, 0, vw, vh); O.drawArrays.call(gl, gl.TRIANGLES, 0, 3);
  };
  const preparar = (c) => {
    if (c.rotos) return; const { gl } = c;
    c.rotos = programa(gl, FS_ROTOS); c.bloques = programa(gl, FS_BLOQUES); c.uno = lienzo(gl, gl.RGBA8, CX, CY);
  };

  /* ---------- dónde estamos ---------- */
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const estado = () => {
    const M = window.Malkevnia, modo = M?.modos?.actual, i = M?.modos?.instancia ?? M?.superficies?.instancia, cam = modo === 'nave' ? M?.camera : i?.camera, s = i?.superficie;
    return { t: Math.round(performance.now()), modo, id: M?.modos?.id ?? undefined, sala: modo === 'nave' ? document.getElementById('roomName')?.textContent : undefined, fase: s?.estado, hora: s ? r3(s.hora) : undefined, clima: s?.clima?.nombre ?? (typeof s?.clima === 'string' ? s.clima : undefined),
      pos: cam?.position?.toArray?.().map(r3), giro: cam ? [cam.rotation.x, cam.rotation.y, cam.rotation.z].map(r3) : undefined };
  };

  /* ---------- píxeles rotos: tras cada render de three a un destino de coma flotante ---------- */
  /** Las celdas de la textura con algún píxel roto. Espera a la tarjeta: aquí no importa. */
  const celdasRotas = (c, t, w, h) => {
    const { gl } = c; pase(gl, c.rotos, t, w, h, c.uno, CX, CY); const d = new Uint8Array(CX * CY * 4);
    O.bindFramebuffer.call(gl, gl.READ_FRAMEBUFFER, c.uno.f); gl.readPixels(0, 0, CX, CY, gl.RGBA, gl.UNSIGNED_BYTE, d);
    const l = []; for (let i = 0; i < CX * CY; i++) if (d[i * 4] || d[i * 4 + 1]) l.push(i); return l;
  };
  S.vigilar = (renderer) => {
    if (!renderer?.renderBufferDirect || renderer.__ojo) return; renderer.__ojo = true; const pinta = renderer.render, dibuja = renderer.renderBufferDirect;
    renderer.renderBufferDirect = function (cam, esc, geo, mat, obj, grupo) { S.objeto = { mat, obj }; return dibuja.call(this, cam, esc, geo, mat, obj, grupo); };
    renderer.render = function (esc, cam) {
      const r = pinta.call(this, esc, cam); if (!S.activo || S.dentro || S.hecho === S.cuadro) return r;
      const rt = this.getRenderTarget(), gl = this.getContext(), t = rt && !rt.isWebGLCubeRenderTarget && this.properties.get(rt.texture)?.__webglTexture, c = de(gl), d = t && c.tex.get(t); if (!d || d.w < 2) return r;
      try {
        const malas = conEstado(gl, () => { preparar(c); return celdasRotas(c, t, d.w, d.h); }); if (!malas.length) return r;
        S.hecho = S.cuadro; const e = estado(), clave = [e.modo, e.id ?? e.sala, e.fase, d.quien].join('|'); let y = S.rotos.find((x) => x.clave === clave);
        if (!y) S.rotos.push((y = { clave, veces: 0, primero: S.cuadro, estado: e, destino: `${d.formato} ${Math.round(d.w)}x${Math.round(d.h)}`, quien: d.quien, en: [r3(((malas[0] % CX) + 0.5) / CX), r3((((malas[0] / CX) | 0) + 0.5) / CY)], celdas: malas.length }));
        y.veces++; y.ultimo = S.cuadro; if (y.veces === 1 || y.veces === 20) c.fotoDe = { cuadro: S.cuadro, estado: e };
        // lo mismo otra vez, sin que haya cambiado nada, mirando tras cada dibujo
        if ((y.buscado = (y.buscado ?? 0) + 1) <= 6 && S.culpables.filter((q) => q.clave === clave).length < 3) { S.dentro = true; c.inspeccion = true; c.clave = clave; try { pinta.call(this, esc, cam); } finally { S.dentro = false; c.inspeccion = false; } }
      } catch (x) { S.error ??= String(x?.stack ?? x).slice(0, 400); }
      return r;
    };
  };
  // three presenta aquí cada renderer que crea
  window.__THREE_DEVTOOLS__ ??= new EventTarget(); window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => S.vigilar(e.detail));

  /* ---------- al acabar cada fotograma: la imagen final, a bloques ---------- */
  function revisar(c) {
    const { gl } = c; if (gl.isContextLost()) return;
    recoger(c);
    if (!c.pantalla) return; c.pantalla = false;
    if (c.trabajos.length > 4) return; // la tarjeta va por detrás: este se salta
    conEstado(gl, () => {
      preparar(c);
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, bw = Math.ceil(W / BLOQUE), bh = Math.ceil(H / BLOQUE), bytes = bw * bh * 4;
      if (!c.anillo || c.anillo[0].w !== W || c.anillo[0].h !== H) {
        c.anillo?.forEach((l) => soltar(gl, l)); soltar(gl, c.rejilla); c.previo = null;
        c.anillo = Array.from({ length: ANILLO }, () => Object.assign(lienzo(gl, gl.getContextAttributes().alpha ? gl.RGBA8 : gl.RGB8, W, H), { cuadro: -1 })); c.rejilla = lienzo(gl, gl.RGBA8, bw, bh);
      }
      const en = c.anillo[S.cuadro % ANILLO]; en.cuadro = S.cuadro;
      O.bindFramebuffer.call(gl, gl.READ_FRAMEBUFFER, null); O.bindTexture.call(gl, gl.TEXTURE_2D, en.t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
      pase(gl, c.bloques, en.t, W, H, c.rejilla, bw, bh);
      let buzon = c.buzones.pop(); if (!buzon || buzon.bytes < bytes) { if (buzon) gl.deleteBuffer(buzon.b); buzon = { b: gl.createBuffer(), bytes }; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buzon.b); gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ); }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buzon.b); O.bindFramebuffer.call(gl, gl.READ_FRAMEBUFFER, c.rejilla.f); gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      c.trabajos.push({ aviso: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), buzon, bytes, cuadro: S.cuadro, bw, bh, estado: estado() });
      gl.flush();
    });
    if (c.fotoDe?.cuadro === S.cuadro) { foto(c, S.cuadro, 'roto', c.fotoDe.estado); c.fotoDe = null; }
  }
  function recoger(c) {
    const { gl } = c;
    while (c.trabajos.length) {
      const j = c.trabajos[0], q = gl.clientWaitSync(j.aviso, 0, 0); if (q !== gl.ALREADY_SIGNALED && q !== gl.CONDITION_SATISFIED) return;
      c.trabajos.shift(); gl.deleteSync(j.aviso); const d = new Uint8Array(j.bytes), antes = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, j.buzon.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, antes); c.buzones.push(j.buzon); S.revisados++;
      bloquesNegros(c, j, d);
    }
  }
  function bloquesNegros(c, j, d) {
    const { bw, bh } = j, n = bw * bh, negro = new Uint8Array(n), previo = c.previo?.length === n ? c.previo : null, luz = new Uint8Array(n); let total = 0;
    for (let i = 0; i < n; i++) { luz[i] = d[i * 4 + 2]; if (d[i * 4 + 1] >= 242) { negro[i] = 1; total++; } }
    if (previo && total) {
      const media = (l) => l.reduce((s, x) => s + x, 0) / n;
      if (total >= n * 0.9) { // la pantalla entera, de golpe: un fundido va bajando poco a poco
        if (media(previo) > 14 && S.negros.length < 400) { S.negros.push({ cuadro: j.cuadro, px: [0, 0, bw * BLOQUE, bh * BLOQUE], lleno: 1, antes: Math.round(media(previo)), borde: 0, estado: j.estado }); foto(c, j.cuadro, 'negro', j.estado); }
      } else {
        const visto = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
          if (!negro[i] || visto[i]) continue; const cola = [i]; visto[i] = 1; let x0 = bw, x1 = 0, y0 = bh, y1 = 0, area = 0, antes = 0, borde = 0, nb = 0;
          while (cola.length) {
            const k = cola.pop(), x = k % bw, y = (k / bw) | 0; area++; antes += previo[k]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
            for (const [q, ok] of [[k - 1, x > 0], [k + 1, x < bw - 1], [k - bw, y > 0], [k + bw, y < bh - 1]]) if (ok) { if (negro[q]) { if (!visto[q]) { visto[q] = 1; cola.push(q); } } else { borde += luz[q]; nb++; } }
          }
          const w = x1 - x0 + 1, h = y1 - y0 + 1, lleno = area / (w * h); antes /= area; borde /= nb || 1;
          // de golpe (antes había luz), compacto y con luz alrededor: una sombra o el cielo no cambian así
          if (area >= 2 && lleno > 0.72 && antes > 14 && borde > 14 && S.negros.length < 400) {
            S.negros.push({ cuadro: j.cuadro, px: [x0 * BLOQUE, (bh - 1 - y1) * BLOQUE, w * BLOQUE, h * BLOQUE], lleno: r3(lleno), antes: Math.round(antes), borde: Math.round(borde), estado: j.estado });
            if (area >= 4) foto(c, j.cuadro, 'negro', j.estado);
          }
        }
      }
    }
    c.previo = luz;
  }

  /* ---------- la imagen de un fotograma que ya ha pasado ---------- */
  function foto(c, cuadro, que, est) {
    if (S.fotos >= FOTOS || !window.__guardar) return; const { gl } = c, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    for (const k of [cuadro - 1, cuadro]) {
      const l = c.anillo?.find((x) => x.cuadro === k); if (!l || l.guardado === k || l.w !== W) continue; l.guardado = k; S.fotos++;
      const px = new Uint8Array(W * H * 4); conEstado(gl, () => { O.bindFramebuffer.call(gl, gl.READ_FRAMEBUFFER, l.f); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); });
      const im = new ImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
      const nombre = `${que}-${est.modo}-${String(est.id ?? est.sala ?? '').replace(/[^\w-]+/g, '_')}-${k}${k < cuadro ? '-antes' : ''}.jpg`;
      createImageBitmap(im).then(async (b) => { const f = Math.min(1, 1720 / W), o = new OffscreenCanvas(Math.round(W * f), Math.round(H * f)); o.getContext('2d').drawImage(b, 0, 0, o.width, o.height); const u = new Uint8Array(await (await o.convertToBlob({ type: 'image/jpeg', quality: 0.82 })).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); window.__guardar(nombre, btoa(s)); });
    }
  }

  /* ---------- quién lo pinta: el primer dibujo que deja un píxel roto en el destino ---------- */
  function inspeccionar(c, adjuntos) {
    const { gl } = c; let hallado = null;
    conEstado(gl, () => {
      preparar(c); const a = adjuntos[gl.COLOR_ATTACHMENT0]; let t = null, w, h, f = null;
      if (a?.t && c.tex.has(a.t)) { t = a.t; ({ w, h } = c.tex.get(t)); f = c.dibujo; }
      else if (a?.r) { // multimuestra: se resuelve en una copia
        const r = c.rb.get(a.r); if (!r || !FLOTANTES[r.formato]) return; ({ w, h } = r);
        if (!c.copia || c.copia.w !== w || c.copia.h !== h || c.copia.formato !== r.formato) { soltar(gl, c.copia); c.copia = Object.assign(lienzo(gl, r.formato, w, h), { formato: r.formato }); }
        O.bindFramebuffer.call(gl, gl.READ_FRAMEBUFFER, c.dibujo); O.bindFramebuffer.call(gl, gl.DRAW_FRAMEBUFFER, c.copia.f); O.blitFramebuffer.call(gl, 0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); t = c.copia.t; f = c.copia.f;
      }
      if (!t || !(w > 1)) return;
      const celdas = celdasRotas(c, t, w, h); if (!celdas.length) return;
      const cx = celdas[0] % CX, cy = (celdas[0] / CX) | 0, x0 = Math.floor((cx * w) / CX), y0 = Math.floor((cy * h) / CY), x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * w) / CX)), y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * h) / CY)), v = new Float32Array((x1 - x0) * (y1 - y0) * 4);
      O.bindFramebuffer.call(gl, gl.READ_FRAMEBUFFER, f); gl.readPixels(x0, y0, x1 - x0, y1 - y0, gl.RGBA, gl.FLOAT, v); const px = [];
      for (let i = 0; i < v.length && px.length < 4; i += 4) if (![v[i], v[i + 1], v[i + 2], v[i + 3]].every(Number.isFinite)) px.push({ x: x0 + ((i / 4) % (x1 - x0)), y: y0 + Math.floor(i / 4 / (x1 - x0)), v: [v[i], v[i + 1], v[i + 2], v[i + 3]].map(String) });
      hallado = { celdas: celdas.length, tam: [w, h], px };
    });
    if (!hallado) return; c.inspeccion = false;
    const p = gl.getParameter(gl.CURRENT_PROGRAM), fs = p ? gl.getAttachedShaders(p).map((s) => gl.getShaderSource(s)).find((s) => /gl_FragColor|pc_fragColor|out\s+(highp\s+)?vec4/.test(s) && !/gl_Position\s*=/.test(s)) ?? '' : '', uni = {};
    if (p) for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n && Object.keys(uni).length < 90; i++) { const u = gl.getActiveUniform(p, i); if (u.size > 1 || /Matrix|SAMPLER/.test(u.name)) continue; const x = gl.getUniform(p, gl.getUniformLocation(p, u.name)); uni[u.name] = typeof x === 'number' ? r3(x) : x?.length <= 4 ? [...x].map(r3) : typeof x; }
    const { mat, obj } = S.objeto ?? {}, padres = []; for (let q = obj; q && padres.length < 6; q = q.parent) padres.push(q.name || q.type);
    let suma = 0; for (let i = 0; i < fs.length; i++) suma = (suma * 31 + fs.charCodeAt(i)) | 0; const archivo = `sombreador-${(suma >>> 0).toString(16)}.txt`;
    S.culpables.push({ clave: c.clave, dibujo: c.n, sombreador: fs.match(/#define SHADER_NAME (.*)/)?.[1], tipo: fs.match(/#define SHADER_TYPE (.*)/)?.[1], letras: fs.length, archivo, material: mat && { nombre: mat.name, tipo: mat.type, transparente: mat.transparent, mezcla: mat.blending }, objeto: padres.join(' < '), copias: obj?.count, sitio: obj?.matrixWorld ? [12, 13, 14].map((k) => r3(obj.matrixWorld.elements[k])) : undefined, ...hallado, estado: estado(), uniformes: uni });
    window.__guardar?.(archivo, btoa(unescape(encodeURIComponent(fs))));
  }

  /* ---------- el reloj ---------- */
  const raf = window.requestAnimationFrame.bind(window); let ultimo = -1;
  window.requestAnimationFrame = (cb) => raf((t) => {
    if (t !== ultimo) { ultimo = t; S.cuadro++; for (const c of ctx.values()) c.n = 0; }
    try { cb(t); } finally { for (const c of ctx.values()) { if (!S.activo) c.pantalla = false; else try { revisar(c); } catch (e) { S.error ??= String(e?.stack ?? e).slice(0, 400); } } }
  });
}
