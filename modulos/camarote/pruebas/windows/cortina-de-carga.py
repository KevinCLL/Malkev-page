#!/usr/bin/env python3
# La barra de las pantallas de carga la mueve el compositor de Chrome, no la página, y cuenta lo que falta de verdad.   python3 cortina-de-carga.py <carpeta de la nave, con unificada/ y modulos/>
# Vale también con solo una de las dos carpetas: cambia los ficheros que encuentre.
import sys, pathlib
d = pathlib.Path(sys.argv[1]); hechos = 0
def cambia(f, pares):
    global hechos
    if not (d / f).exists(): return
    t = (d / f).read_text(encoding='utf8')
    for a, b in pares:
        if t.count(a) != 1: sys.exit(f'{f}: no está una sola vez: {a[:90]}')
        t = t.replace(a, b)
    (d / f).write_text(t, encoding='utf8'); hechos += 1; print(f, len(t.encode()))

# Pantalla de inicio: el relleno crecía con `width`, que obliga a colocar y pintar la barra en cada fotograma. Ahora crece con `transform`,
# y lleva el mismo brillo que la pantalla de carga de los viajes. El ancho se sigue apuntando en el estilo, porque apertura.js lo lee de ahí.
cambia('unificada/hud.js', [
 ("#mk-carga{height:3px;border-radius:3px;background:rgba(170,140,255,.18);overflow:hidden;max-width:360px}\n"
  "#mk-carga i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--accent,#b59bff),var(--glow,#7fd6ff));transition:width .4s}\n",
  "#mk-carga{position:relative;height:3px;border-radius:3px;background:rgba(170,140,255,.18);overflow:hidden;max-width:360px}\n"
  "#mk-carga i{display:block;height:100%;width:100%!important;background:linear-gradient(90deg,var(--accent,#b59bff),var(--glow,#7fd6ff));transform:scaleX(0);transform-origin:0 50%;transition:transform .4s;will-change:transform}\n"
  "#mk-carga::after{content:'';position:absolute;inset:0 auto 0 0;width:22%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-100%);animation:mk-brillo 2.4s cubic-bezier(.5,0,.5,1) infinite;will-change:transform}\n"
  "#mk-carga.pasos i{transition:none}#mk-carga.lista::after{display:none}\n"
  "@keyframes mk-brillo{to{transform:translateX(455%)}}\n"),
 ("@media (prefers-reduced-motion:reduce){.mk-toast,#mk-carga i{transition:none}}\n",
  "@media (prefers-reduced-motion:reduce){.mk-toast,#mk-carga i{transition:none}#mk-carga::after{animation:none}}\n"),
 ("  let listas = 0;            // 0..1: salas preparadas, la segunda mitad de la barra\n",
  "  let listas = 0;            // 0..1: salas preparadas, el último tramo de la barra\n"
  "  let esperan = 0, montado = false, lleno = 0;   // cuántas extensiones habrá, si ya están todas, y lo que enseña la barra\n"
  "  // Al final (desde .85) la nave dibuja cada sala una vez y mide la tarjeta: ahí la barra va a pasos y el brillo se para al acabar su pasada, para no estorbar.\n"
  "  // Moviéndose a la vez, sin tarjeta gráfica se embarcaba un segundo más tarde.\n"
  "  const DIBUJA = .85; barra.addEventListener('animationiteration', () => { if (listas >= DIBUJA) barra.classList.add('lista'); });\n"),
 ("    const ex = [...extra.values()];\n"
  "    const total = nave.total + ex.length, hechos = Math.min(nave.hechos, nave.total) + ex.filter(e => e.estado !== 'cargando').length;\n"
  "    const f = Math.min(1, .5 * hechos / Math.max(1, total) + .5 * listas);\n"
  "    barra.firstChild.style.width = Math.round(100 * f) + '%'; alAvanzar(f);\n",
  "    // Cada parte ocupa en la barra lo que suele ocupar en el reloj: la nave, un 15 %; montar las salas, un 55 %; prepararlas, un 30 %. Nunca retrocede.\n"
  "    const ex = [...extra.values()], montadas = montado ? 1 : ex.filter(e => e.estado !== 'cargando').length / Math.max(1, esperan, ex.length);\n"
  "    const f = lleno = Math.max(lleno, Math.min(1, .15 * Math.min(1, nave.hechos / nave.total) + .55 * montadas + .3 * listas));\n"
  "    // El relleno y el brillo se mueven con `transform`: los lleva el compositor y siguen aunque la página, o los hilos que la pintan, estén ocupados.\n"
  "    // El ancho no se ve (la hoja lo pisa): es de donde lee el avance la cinemática (modulos/intro/apertura.js).\n"
  "    const r = barra.firstChild.style; r.width = Math.round(100 * f) + '%'; r.transform = `scaleX(${f.toFixed(4)})`; alAvanzar(f);\n"),
 ("    paso(id, nombre) { extra.set(id,",
  "    /** Cuántas extensiones se van a montar. La nave ya ha dicho que todo está en línea, y aún faltan ellas. */\n"
  "    faltan(n) { esperan = n; if (estado && n && nave.hechos >= nave.total) estado.textContent = 'Abriendo las salas…'; pintar(); },\n"
  "    paso(id, nombre) { extra.set(id,"),
 ("    preparacion(f) { listas = f; pintar(); },\n", "    preparacion(f) { listas = f; barra.classList.toggle('pasos', f >= DIBUJA); if (f < DIBUJA) barra.classList.remove('lista'); pintar(); },\n"),
 ("    terminar() { nave.hechos = nave.total; pintar(); },\n",
  "    terminar() { nave.hechos = nave.total; montado = true; pintar(); },\n"),
])

# La capa sabe cuántas extensiones hay: se lo dice a la barra antes de empezar con la primera.
cambia('unificada/capa.js', [
 ("  empieza('módulos');\n  Promise.allSettled(luces.map(cargar))",
  "  empieza('módulos'); carga.faltan(EXTENSIONES.filter(e => !e.activa || e.activa()).length);\n  Promise.allSettled(luces.map(cargar))"),
])

# Pantalla de carga de los viajes: el brillo se movía con `left`.
cambia('modulos/intro/carga.js', [
 (".mkc-barra i{position:absolute;inset:0 auto 0 0;width:100%;transform-origin:0 50%;transform:scaleX(0);\n",
  ".mkc-barra i{position:absolute;inset:0 auto 0 0;width:100%;transform-origin:0 50%;transform:scaleX(0);will-change:transform;\n"),
 (".mkc-barra b{position:absolute;top:0;bottom:0;width:22%;left:-22%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);\n"
  "  animation:mkc-brillo 2.4s cubic-bezier(.5,0,.5,1) infinite}\n@keyframes mkc-brillo{to{left:100%}}\n",
  "/* Con transform y no con left: así lo mueve el compositor, y sigue andando aunque la página esté ocupada */\n"
  ".mkc-barra b{position:absolute;top:0;bottom:0;width:22%;left:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);\n"
  "  transform:translateX(-100%);animation:mkc-brillo 2.4s cubic-bezier(.5,0,.5,1) infinite;will-change:transform}\n@keyframes mkc-brillo{to{transform:translateX(455%)}}\n"),
 (".mkc.mkc-indet .mkc-barra i{transform:none!important;width:34%;border-radius:3px;animation:mkc-vaiven 1.9s cubic-bezier(.45,0,.55,1) infinite alternate}\n",
  ".mkc.mkc-indet .mkc-barra i{width:34%;border-radius:3px;animation:mkc-vaiven 1.9s cubic-bezier(.45,0,.55,1) infinite alternate}\n"),
 ("@keyframes mkc-vaiven{from{left:-6%}to{left:72%}}\n",
  "@keyframes mkc-vaiven{from{transform:translateX(-17.6%)}to{transform:translateX(211.8%)}}   /* de -6 % a 72 % de la barra */\n"),
])
if not hechos: sys.exit('no hay ni unificada/hud.js ni modulos/intro/carga.js en esa carpeta')
