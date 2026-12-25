#!/usr/bin/env python3
# Las recreativas esperan a que la nave esté lista para crear sus juegos.   python3 parche.py <carpeta modulos/recreativas>
import sys, pathlib
d = pathlib.Path(sys.argv[1])
def cambia(f, pares, hace_falta=True):
    if not hace_falta and not (d / f).exists(): return
    t = (d / f).read_text(encoding='utf8')
    for a, b in pares:
        if t.count(a) != 1: sys.exit(f'{f}: no está una sola vez: {a[:70]}')
        t = t.replace(a, b)
    (d / f).write_text(t, encoding='utf8'); print(f, len(t.encode()))
cambia('sala-recreativa.js', [
 (" *  aplazar     true: los juegos se crean a ratos, cuando la página no tiene otra cosa que hacer (sala.preparada avisa al acabar)\n",
  " *  aplazar     true: los juegos se crean a ratos, cuando la página no tiene otra cosa que hacer (sala.preparada avisa al acabar)\n"
  " *  cuando      promesa: con `aplazar`, no se empieza ningún juego hasta que se cumpla. Mientras, la máquina enseña su título\n"),
 ("onEstado = null, aplazar = false,\n", "onEstado = null, aplazar = false, cuando = null,\n"),
 ("  let encargo = 0, cerrada = false, avisar = null;\n", "  let encargo = 0, cerrada = false, avisar = null, faltan = false;\n"),
 ("    if (tareas.length) encargo = enRato(faena); else avisar();\n", "    if (tareas.length) encargo = enRato(faena); else if (!faltan) avisar();\n"),
 ("""    if (aplazar) encargar(...maquinas.map(m => ms => { const lista = m.juego.preparar(ms); if (lista) m.textura.needsUpdate = true; return lista; }));
    if (tarde) encargar(""",
  """    const crearJuegos = () => { faltan = false; if (!cerrada) encargar(...maquinas.map(m => ms => { const lista = m.juego.preparar(ms); if (lista) m.textura.needsUpdate = true; return lista; })); };
    if (aplazar && cuando) { faltan = true; Promise.resolve(cuando).then(crearJuegos, crearJuegos); } else if (aplazar) crearJuegos();
    if (tarde) encargar("""),
 ("    if (!tareas.length) avisar();\n  });\n", "    if (!tareas.length && !faltan) avisar();\n  });\n"),
])
cambia('montaje.js', [
 ("  let quitada = false;\n  const handle = await M.registerModule('recreativa', {\n",
  """  // Crear los juegos pinta en lienzos que lleva la tarjeta gráfica. Con la nave compilando sombreadores, la primera vez Chrome pone detrás
  // un programa suyo y nadie recibe respuesta hasta que se vacía la cola: se empieza cuando la nave dice que ya está.
  const naveLista = M.preparada || Promise.race([
    new Promise(r => addEventListener('malkevnia:loaded', () => queueMicrotask(() => r(M.preparada)), { once: true })),
    new Promise(r => setTimeout(r, 90000)),   // una nave que no avisa
  ]);

  let quitada = false;
  const handle = await M.registerModule('recreativa', {
"""),
 ("casco: false, luces: false, calidad: calidad(), aplazar: true,\n", "casco: false, luces: false, calidad: calidad(), aplazar: true, cuando: naveLista,\n"),
])
cambia('README.md', [
 ("""`aplazar` (crea los juegos en los ratos libres del navegador; la promesa
  `sala.preparada` avisa cuando están los seis)""",
  """`aplazar` (crea los juegos en los ratos libres del navegador; la promesa
  `sala.preparada` avisa cuando están los seis), `cuando` (otra promesa: con `aplazar`, no se empieza ninguno hasta que se cumpla)"""),
 ("  mientras el navegador no tiene otra cosa (`aplazar`), así que no alarga la carga.\n",
  """  mientras el navegador no tiene otra cosa (`aplazar`), y no antes de que la nave esté lista (`cuando`, en `montaje.js`). Crearlos pinta en
  lienzos de la tarjeta: si está compilando sombreadores, la primera vez Chrome pone detrás un programa suyo y ni ella ni el resto del
  navegador contestan hasta que se vacía la cola. En dos trazas de Windows fueron 1,5 y 7,2 s.
"""),
], hace_falta=False)
