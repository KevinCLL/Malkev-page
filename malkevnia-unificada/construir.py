#!/usr/bin/env python3
"""Monta la build unificada de La Malkevnia.

  python3 construir.py [--dist DIR] [--publicar]

1. Copia el motor de la nave tal cual desde /mnt/project-files/nave-3d/ (index.html, integracion.js, layout.json).
2. Copia los ficheros de ejecución de cada módulo de /mnt/project-files/modulos/<m>/ y del universo
   (/mnt/project-files/universo-3d/), sin demos, capturas ni scripts de generación.
3. Añade la capa unificada (unificada/) y los datos (datos/).
4. Inserta en index.html, justo después del importmap, la hoja de estilo común y unificada/previo.js
   (que prepara datos, audio compartido, enlaces y registra la capa como extra de la nave).
5. Escribe version.json con la fecha y la versión de origen de cada pieza.

Con --publicar copia además la build a /mnt/project-files/modulos/nave-unificada/ (la recoge la web Astro)
y la fuente a /mnt/project-files/malkevnia-unificada/.

Con MALKEVNIA_PIEZAS=<carpeta> las piezas salen de una copia de nave-3d/, universo-3d/, modulos/ y lore/. Mientras se prueba una versión,
los hilos siguen dejando cosas en la carpeta compartida: con una copia, lo que se prueba y lo que sale es lo mismo.
No modifica nada en las carpetas de origen.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, time
from pathlib import Path

AQUI = Path(__file__).resolve().parent
COMUN = Path('/mnt/project-files')                       # la carpeta compartida: ahí se deja con --publicar
PF = Path(os.environ.get('MALKEVNIA_PIEZAS') or COMUN)   # de dónde salen las piezas
NAVE = PF / 'nave-3d'
UNIVERSO = PF / 'universo-3d'
MODULOS = PF / 'modulos'

# lo que no viaja en la build: demos, pruebas, capturas, generadores
EXCLUIR_NOMBRE = re.compile(r'^(_.*|demo.*|index\.html|ejemplo.*\.html|.*\.playwright\.js|prueba.*|test.*|.*\.py|.*\.md|.*\.d\.ts|captura.*|.*\.png|.*\.html)$', re.I)
EXCLUIR_DIR = {'capturas', 'demo', 'prueba', 'pruebas', 'test', 'tests', 'node_modules', '__pycache__', 'build', 'dist', 'out', 'dev', 'trabajo', 'src', 'fuente', 'scripts'}
PERMITIDAS = {'.js', '.mjs', '.json', '.jpg', '.jpeg', '.webp', '.css', '.woff2', '.glb', '.gltf', '.bin', '.ktx2', '.svg', '.txt'}
# módulos que viven en otro sitio, que no son de la nave o que se han descartado (la nave se vive en solitario)
NO_COPIAR = {'nave-unificada', 'multijugador'}
# arreglos de una línea que ya se han pedido al hilo del módulo: (fichero de la build, texto roto, texto bueno, motivo).
# En cuanto el módulo trae el suyo, el texto roto deja de aparecer y el parche no hace nada (se puede borrar).
PARCHES = [
    ('integracion.js', "ctx.onFrame((t, dt) => { cine.update(dt);",
     "ctx.onFrame((t, dt) => { if (cine.mode !== 'proyeccion' && window.Malkevnia.visibilidad?.ve('proyeccion') === false) return; cine.update(dt);",
     'la pantalla del cine se redibujaba y se subía entera (2,7 MB) 30 veces por segundo desde cualquier sala'),
    ('integracion.js', "onRender: () => { tex.needsUpdate = true; },",
     "onRender: () => { tex.needsUpdate = true; }, seVe: () => !document.documentElement.classList.contains('mk-telon') && window.Malkevnia.visibilidad?.ve('ordenador') !== false,",
     'no se ve desde otra sala ni con el telón echado; al volver a verla se pone al día sola'),
    ('modulos/ordenador-abordo/ordenador-abordo.js', "const baseUrl = opts.baseUrl ?? 'https://malkevnia.com';",
     "const enLaWeb = (() => { try { return window.parent !== window && window.parent.location.origin === location.origin; } catch { return false; } })();\n  const baseUrl = opts.baseUrl ?? (enLaWeb ? location.origin : 'https://malkevnia.com');",
     'dentro de la web, «abrir» lleva a la entrada en esa misma web'),
    ('index.html', "{ pr.hidden = false; pr.innerHTML = (TOUCH ? '' : '<kbd>E</kbd>') + nearest.label; $('act').hidden = !TOUCH; }",
     "{ pr.hidden = false; if (pr._l !== nearest.label) { pr._l = nearest.label; pr.innerHTML = (TOUCH ? '' : '<kbd>E</kbd>') + nearest.label; } $('act').hidden = !TOUCH; }",
     'el aviso de la mirilla se volvía a escribir en cada fotograma, y con él se recolocaba la página'),
    ('index.html', "anim.push((t, dt) => { for (const f of frameHooks) { try { f(t, dt); } catch (e) { console.error(e); frameHooks.delete(f); } } });",
     "anim.push(anim.ganchos = (t, dt) => { const c = window.MALKEVNIA_CRONO; for (const f of frameHooks) { const a = performance.now(); try { f(t, dt); } catch (e) { console.error(e); frameHooks.delete(f); } c?.(f, performance.now() - a); } });",
     'para el registro de saltos: cuánto tarda cada pieza en cada fotograma'),
    ('index.html', "const onFrame = fn => { frameHooks.add(fn); return", "const onFrame = fn => { frameHooks.add(fn); window.MALKEVNIA_FIRMA?.(fn); return",
     'y de quién es cada una'),
    ('index.html', "  for (const a of anim) a(t, dt);", "  for (const a of anim) { const h = performance.now(); a(t, dt); if (a !== anim.ganchos) window.MALKEVNIA_CRONO?.(a, performance.now() - h); }",
     'también las que la nave anima por su cuenta'),
    ('modulos/kallax-3d/kallax-3d.js', "M(new THREE.MeshStandardMaterial({ map: tex, roughness: .82 }));",
     "M(new THREE.MeshStandardMaterial({ color: '#8c8c8c', map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .7, roughness: .82 }));",
     'la portada de un juego en la mano se quedaba casi negra; con la receta de los libros se lee (hallazgo del hilo de pruebas)'),
    ('modulos/kallax-3d/kallax-3d.js', """const FONT = '"Segoe UI", system-ui""", """const FONT = '"Exo 2", "Segoe UI", system-ui""",
     'lomos y portadas de la Kallax con la letra de la nave'),
    ('integracion.js', "catch (e) { console.warn(name, e); status(name, false); } };", "catch (e) { console.warn(name, e); status(name, false); } await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); };",
     'entre módulo y módulo se suelta la página: esperar a una promesa ya cumplida no la suelta (hallazgo del hilo de la carga)'),
    # `player.seated` lo comparten las recreativas y el camarote: la butaca solo se da por aludida si quien está sentado se sentó en ella
    ('integracion.js', "const stand = () => { if (!player.seated) return; player.seated = false; player.eye = undefined; N.teleport(saved.x, saved.z);",
     "const stand = () => { if (!saved || !player.seated) return; const v = saved; saved = null; player.seated = false; player.eye = undefined; if (inRoom()) N.teleport(v.x, v.z);",
     'levantarse de la butaca del cine, solo si se está en ella'),
    ('integracion.js', "            if (!player.seated) return false;\n            if (e.code === 'Escape' || e.code === 'KeyE') { stand(); return true; }",
     "            if (!saved || !player.seated) return false;\n            if (e.code === 'Escape' || e.code === 'KeyE') { stand(); return true; }",
     'lo mismo, con las teclas'),
    ('integracion.js', "const { init } = await pre.kal;", """const { init } = await pre.kal; await fontsReady(['600 22px "Exo 2"', '700 40px "Exo 2"']);""",
     'y los lomos se pintan cuando esa letra ya ha llegado'),
    # La nebulosa del cielo se calcula con un sombreador que no cuelga de ninguna pieza: se enseña para poder pedirlo con los demás.
    ('universo-3d/universo.js', "  let asked = !!renderer || manual;\n  nebula.onBeforeRender = (r) => {",
     "  let asked = !!renderer || manual;\n  nebula.userData.hornear = (r, ya) => { if (ya && asked) return; asked ||= !!ya; bake(r); };\n  nebula.onBeforeRender = (r) => {",
     'la nebulosa del cielo se calcula cuando su sombreador está listo, y una sola vez'),
    # Medir un texto a cada medio píxel de tamaño costaba un segundo entero con 300 libros: la anchura es proporcional al tamaño.
    ('modulos/libreria-3d/libreria-3d.js', "const medir = (s, size) => { ctx.font = `${peso} ${size}px ${fam}`; return ctx.measureText(s).width; };",
     "const anchos = new Map(), medir = (s, size) => { let a = anchos.get(s); if (a === undefined) { ctx.font = `${peso} 64px ${fam}`; anchos.set(s, a = ctx.measureText(s).width / 64); } return a * size; };",
     'cada título se mide una vez y no una por tamaño'),
    # Son 24 MB: en mitad de los sombreadores paraban la página hasta 0,7 s en Windows. La cortina las sube luego, con las demás.
    ('modulos/libreria-3d/libreria-3d.js', "      listo.then(() => { if (vivo) for (const t of [...texAtlas, ...paginasLomo.map(p => p.tex)]) renderer.initTexture?.(t); });\n", "      // (las sube la cortina de la nave)\n",
     'las portadas se suben cuando los sombreadores han terminado (lo midió el hilo de la carga)'),
    ('modulos/ordenador-abordo/ordenador-abordo.js', " piezas con nombre, de 310{/}", " piezas con nombre{/}",
     'dentro de la web el catálogo cambia y ese total era fijo'),
    ('modulos/ordenador-abordo/ordenador-abordo.js', "{o}${games.length} piezas{/}", "{o}${games.length} con nombre{/}",
     'al arrancar, la consola decía 270 piezas y el resto de la nave, 310: son las que tienen nombre'),
    # Los carteles del cine: a cada película se le pintaba un cartel inventado mientras llegaba el suyo (medio segundo en la primera visita).
    ('modulos/sala-cine/sala-cine.js', "const c = canvas(512, 768); const film = films[i]; drawPoster(c, film); const t = ctex(c);",
     "const c = canvas(512, 768); const film = films[i]; if (film.poster) { const g = c.getContext('2d'); g.fillStyle = '#0d0818'; g.fillRect(0, 0, 512, 768); } else drawPoster(c, film); const t = ctex(c);",
     'quien tiene cartel lo espera en oscuro'),
    ('modulos/sala-cine/sala-cine.js', "}).catch(() => { /* sin CORS o sin red: se queda el póster generado */ });", "}).catch(() => { drawPoster(c, film); t.needsUpdate = true; });",
     'y el inventado se pinta solo si el suyo no llega'),
    # Los viajes se preparan mientras la nave se oscurece, en vez de esperar antes los 0,6 s del fundido (unificada/fundido.js).
    ('index.html', """  $('fade').style.opacity = 1; await new Promise(r => setTimeout(r, 600));
  inUniverse = true;""",
     """  const luz = await window.MALKEVNIA_FUNDIDO.oscurecer();
  inUniverse = true;""",
     'el universo se prepara mientras la nave se oscurece'),
    ('index.html', """const wrap = document.createElement('div'); wrap.id = 'uniWrap'; const c = document.createElement('canvas'); wrap.appendChild(c); document.body.appendChild(wrap);
  const exit = async () => {
    $('fade').style.opacity = 1; await new Promise(r => setTimeout(r, 600));""",
     """const wrap = document.createElement('div'); wrap.id = 'uniWrap'; wrap.style.opacity = 0; const c = document.createElement('canvas'); wrap.appendChild(c); document.body.appendChild(wrap);
  const exit = async () => {
    await window.MALKEVNIA_FUNDIDO.aNegro();""",
     'lo mismo'),
    ('index.html', "try { mod = await import('./universo-3d/universo.js'); }", "try { mod = await import('./universo-3d/universo.js'); mod.preload?.(); }",
     'la nave pequeña y los siete mundos viajan durante el fundido (lo pide el hilo del universo)'),
    ('index.html', "onExit: exit, intro: false });", "onExit: exit, intro: false, first: planetId || undefined });",
     'y se prepara primero el mundo al que se va'),
    ('index.html', "await uni.ready; emit('modeready', { mode: 'universo'",
     "await uni.ready; await luz.negro; if (!wrap.isConnected) return; wrap.style.opacity = ''; emit('modeready', { mode: 'universo'",
     'lo mismo; y si mientras tanto se ha salido, `exit` ya lo ha soltado'),
    ('index.html', "catch (err) { console.error(err); wrap.remove(); inUniverse = false;",
     "catch (err) { if (!wrap.isConnected) return; console.error(err); wrap.remove(); inUniverse = false;",
     'lo que falle después de salir no es un fallo en el salto'),
    # La cortina se abre con los paneles del viaje ya ensayados debajo (unificada/paneles.js): si no, Chrome compila sus programas a la vista.
    ('index.html', "Inténtalo de nuevo más tarde.'); }\n  $('fade').style.opacity = 0;\n}", "Inténtalo de nuevo más tarde.'); }\n  await window.MALKEVNIA_FUNDIDO.abrirSobre(wrap, 'universo');\n}",
     'los paneles del universo se ensayan con la cortina echada'),
    ('integracion.js', "      wrap.querySelector('.s-back').onclick = leave;\n      $('fade').style.opacity = 0;", "      wrap.querySelector('.s-back').onclick = leave;\n      await window.MALKEVNIA_FUNDIDO.abrirSobre(wrap, 'museo');",
     'los de los museos, igual'),
    ('integracion.js', "'No se pudo iniciar el vuelo libre.'); }\n      $('fade').style.opacity = 0;", "'No se pudo iniciar el vuelo libre.'); }\n      await window.MALKEVNIA_FUNDIDO.abrirSobre(wrap, 'vuelo');",
     'y los del vuelo libre'),
    # Un logro conseguido mientras se carga (el de seguir a bordo de madrugada) salía detrás de la pantalla de inicio, donde no se lee.
    ('modulos/logros/montaje.js', "    logros.hold(cinematica || duerme || resta > 0);", "    logros.hold(cinematica || duerme || resta > 0 || !jugando());",
     'los avisos de logros esperan a que se embarque'),
    ('modulos/logros/montaje.js', "  quitar.push(() => clearTimeout(reloj));\n\n  /* ── los paquetes", "  quitar.push(() => clearTimeout(reloj)); revisar();\n\n  /* ── los paquetes",
     'lo mismo, desde el principio'),
    # El destello de la misión en curso cambiaba el difuminado de su sombra en cada fotograma: había que repintar la ficha entera y Chrome
    # preparaba un programa por cada anchura, siete seguidos. Ahora la sombra es fija y lo que cambia es cuánto se ve.
    ('modulos/logros/logros.js', ".lg-rastreo.is-flash{animation:lg-flash 1.2s ease-out}",
     ".lg-rastreo{position:relative}\n.lg-rastreo::after{content:'';position:absolute;inset:-1px;border-radius:inherit;box-shadow:0 0 0 3px var(--lg-glow),0 0 24px var(--lg-glow);opacity:0;pointer-events:none}\n.lg-rastreo.is-flash::after{animation:lg-flash 1.2s ease-out}",
     'el destello de la misión no repinta su sombra'),
    ('modulos/logros/logros.js', "@keyframes lg-flash{0%{box-shadow:0 0 0 0 var(--lg-glow)}30%{box-shadow:0 0 0 3px var(--lg-glow),0 0 24px var(--lg-glow)}100%{box-shadow:0 0 0 0 transparent}}", "@keyframes lg-flash{30%{opacity:1}}",
     'lo mismo'),
    ('modulos/logros/logros.js', ".lg-tablero .lg-fondo,.lg-rastreo.is-flash,.is-foco{animation:none!important}", ".lg-tablero .lg-fondo,.lg-rastreo.is-flash::after,.is-foco{animation:none!important}",
     'y con «reducir movimiento» sigue sin salir'),
    # La capa lo cambiaba al segundo de abrirse la página, con una línea más, y la portada entera se movía.
    ('index.html', "<dt>Plano</dt><dd>Toca el plano para ir a una sala</dd>", "<dt>Arriba a la derecha</dt><dd>Plano (toca una sala para ir), pausa y ajustes</dd>",
     'la ayuda táctil dice lo mismo desde el principio'),
    # Con el gato Sputnik junto a una válvula, la E lo acariciaba aunque se mirase la válvula (hallazgo del hilo de pruebas).
    ('index.html', "for (const it of interact) { const dd = Math.hypot(player.x - it.x, player.z - it.z); if (dd < it.r && dd < best) { best = dd; nearest = it; } }",
     "const mx = -Math.sin(player.yaw), mz = -Math.cos(player.yaw);\n  for (const it of interact) { const ax = it.x - player.x, az = it.z - player.z, dd = Math.hypot(ax, az); if (dd >= it.r) continue; const peso = dd * (1 + (1 - (ax * mx + az * mz) / (dd || 1)) * .9); if (peso < best) { best = peso; nearest = it; } }",
     'la E usa lo que se mira: lo que queda a la espalda cuenta como si estuviera casi el triple de lejos'),
    # Dos pulsaciones seguidas en la mesa (o en el botón de un museo) abrían dos viajes, uno encima del otro; al volver solo se cerraba uno,
    # y la pantalla podía quedarse en negro. Lo comprueba humo/doble.cjs.
    ('index.html', "let uni = null;\nasync function openUniverse(planetId) {\n  let mod;",
     "let uni = null, pedido = false;\nasync function openUniverse(planetId) {\n  if (inUniverse || pedido) return; pedido = true;\n  let mod;",
     'el universo se abre una sola vez'),
    ('index.html', "  catch {\n    showPanel('Navegación', 'Ordenador de navegación',", "  catch {\n    pedido = false; showPanel('Navegación', 'Ordenador de navegación',",
     'si no llega, se puede volver a pedir'),
    ('index.html', "  inUniverse = true; if (locked) document.exitPointerLock();\n  for (const k in keys) keys[k] = false;\n  setMode('universo'",
     "  inUniverse = true; pedido = false; if (locked) document.exitPointerLock();\n  for (const k in keys) keys[k] = false;\n  setMode('universo'",
     'lo mismo'),
    ('index.html', "  const exit = async () => {\n    await window.MALKEVNIA_FUNDIDO.aNegro();\n    try { uni?.stop?.()",
     "  let fuera = false;\n  const exit = async () => {\n    if (fuera) return; fuera = true;\n    await window.MALKEVNIA_FUNDIDO.aNegro();\n    try { uni?.stop?.()",
     'y se cierra una sola vez'),
    ('integracion.js', "    const descend = async id => {\n      $('panel').hidden = true; N.setModal(false);",
     "    let bajando = false;\n    const descend = async id => { if (bajando) return; bajando = true; try { await bajarA(id); } finally { bajando = false; } };\n    const bajarA = async id => {\n      $('panel').hidden = true; N.setModal(false);",
     'los museos, igual'),
    ('integracion.js', """      $('fade').style.opacity = 1; await wait(600);
      if (document.pointerLockElement) document.exitPointerLock();
      N.setAway(true); cm()?.setEnabled(false); mode('superficie', id);
      const wrap = document.createElement('div'); wrap.id = 'surf';""",
     """      const luz = await window.MALKEVNIA_FUNDIDO.oscurecer();
      if (document.pointerLockElement) document.exitPointerLock();
      N.setAway(true); cm()?.setEnabled(false); mode('superficie', id);
      const wrap = document.createElement('div'); wrap.id = 'surf'; wrap.style.opacity = 0;""",
     'los museos, igual'),
    ('integracion.js', """txt.append(b, h.texto); } });
      } catch (e)""",
     """txt.append(b, h.texto); } });
        await window.Malkevnia.ensayar?.(ctrl); await luz.negro; wrap.style.opacity = '';
      } catch (e)""",
     'el museo se dibuja una vez entero detrás del fundido (unificada/ensayo.js): congelaba 0,7 s el primer fotograma'),
    ('integracion.js', """        $('fade').style.opacity = 1; await wait(600);
        try { ctrl.dispose(); } catch {}""",
     """        await window.MALKEVNIA_FUNDIDO.aNegro();
        try { ctrl.dispose(); } catch {}""",
     'lo mismo'),
    ('integracion.js', """      $('fade').style.opacity = 1; await wait(600);
      if (document.pointerLockElement) document.exitPointerLock();
      N.setAway(true); cm()?.setEnabled(false); window.AudioNave?.setMuted(true); mode('vuelo');
      const wrap = document.createElement('div'); wrap.id = 'uniWrap';""",
     """      const luz = await window.MALKEVNIA_FUNDIDO.oscurecer();
      if (document.pointerLockElement) document.exitPointerLock();
      N.setAway(true); cm()?.setEnabled(false); window.AudioNave?.setMuted(true); mode('vuelo');
      const wrap = document.createElement('div'); wrap.id = 'uniWrap'; wrap.style.opacity = 0;""",
     'el vuelo, igual'),
    ('integracion.js', """        $('fade').style.opacity = 1; await wait(600);
        try { v?.stop?.(); v?.dispose?.(); } catch {}""",
     """        await window.MALKEVNIA_FUNDIDO.aNegro();
        try { v?.stop?.(); v?.dispose?.(); } catch {}""",
     'lo mismo'),
    ('integracion.js', "        emit('modeready', { mode: 'vuelo', id: null, instancia: v });",
     """        await luz.negro; if (!wrap.isConnected) { v.stop?.(); v.dispose?.(); return; } wrap.style.opacity = '';
        emit('modeready', { mode: 'vuelo', id: null, instancia: v });""",
     'lo mismo; y si mientras tanto se ha salido, se suelta: arrancaba a escondidas y dibujaba el resto de la visita'),
    ('integracion.js', """        v.start();
      } catch (e) { console.warn(e); wrap.remove(); N.setAway(false); cm()?.setEnabled(true); flying = false;""",
     """        v.start(); await Promise.race([v.preparado, wait(9000)]); if (!wrap.isConnected) return;
      } catch (e) { if (!wrap.isConnected) return; console.warn(e); wrap.remove(); N.setAway(false); cm()?.setEnabled(true); flying = false;""",
     'y no se aclara hasta que los fenómenos y los módulos que se suman al vuelo han llegado'),
    ('integracion.js', "onExit: () => leave(), calidad: N.TOUCH ? 'media' : 'alta',", "onExit: () => leave(), calidad: window.Malkevnia.calidad?.() || (N.TOUCH ? 'media' : 'alta'),",
     'el vuelo se abre con la calidad de la nave: salía siempre en alta'),
    ('integracion.js', "id, { calidad: N.TOUCH ? 'media' : 'alta', onHito:", "id, { calidad: window.Malkevnia.calidad?.() || (N.TOUCH ? 'media' : 'alta'), onHito:",
     'y los museos'),
    ('modulos/intro/montaje.js', 'indeterminada: true, retardo: 400 });',
     'indeterminada: true, retardo: 900 });',
     'el modo empieza ahora medio segundo antes: con 0,4 s asomaba en viajes que se abren enseguida'),
    # El motor se montaba de una vez, unos 0,15 s con la página parada. Se suelta entre apartado y apartado, todos antes de que escuche al teclado y al ratón.
    ('index.html', "import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';\n", "import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';\nimport { turno } from './unificada/ritmo.js';\n",
     'el motor se monta por partes'),
    *[('index.html', f"\n{x}\n", f"\nawait turno();\n{x}\n", 'el motor se monta por partes') for x in (
        '/* ---------- Texturas procedurales ---------- */', '/* ---------- Estructura: suelo, techo, paredes ---------- */', '/* ---------- Luces ---------- */', '/* ---------- Exterior: estrellas, nebulosa, planeta ---------- */',
        '/* ---------- Mobiliario por compartimento ---------- */', '// SALA DE MÁQUINAS', '// BITÁCORA', '// BIBLIOTECA', '/* ---------- Jugador ---------- */')],
    ('index.html', "for (const d of DOORS) {\n  const xs =", "for (const d of DOORS) {\n  await turno();\n  const xs =", 'cada puerta pinta sus dos carteles'),
    # La barra de carga de los viajes se movía con `left`, y Chrome tenía que pintarla en cada fotograma: con los sombreadores en cola no salía ninguna imagen (entregas/cortina-de-carga).
    ('modulos/intro/carga.js', "transform-origin:0 50%;transform:scaleX(0);\n", "transform-origin:0 50%;transform:scaleX(0);will-change:transform;\n", 'la barra de los viajes la mueve el compositor'),
    ('modulos/intro/carga.js', "width:22%;left:-22%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);\n  animation:mkc-brillo 2.4s cubic-bezier(.5,0,.5,1) infinite}\n@keyframes mkc-brillo{to{left:100%}}",
     "width:22%;left:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);\n  transform:translateX(-100%);animation:mkc-brillo 2.4s cubic-bezier(.5,0,.5,1) infinite;will-change:transform}\n@keyframes mkc-brillo{to{transform:translateX(455%)}}",
     'y su brillo'),
    ('modulos/intro/carga.js', ".mkc.mkc-indet .mkc-barra i{transform:none!important;width:34%;", ".mkc.mkc-indet .mkc-barra i{width:34%;", 'y su vaivén, cuando no se sabe cuánto falta'),
    ('modulos/intro/carga.js', "@keyframes mkc-vaiven{from{left:-6%}to{left:72%}}", "@keyframes mkc-vaiven{from{transform:translateX(-17.6%)}to{transform:translateX(211.8%)}}", 'de -6 % a 72 % de la barra, como antes'),
    # El panel se abría desplazado hasta su botón de cerrar: en un móvil tumbado empezaba por la mitad del texto.
    ('index.html', "mobileCtl?.setEnabled(false); $('pClose').focus();\n", "mobileCtl?.setEnabled(false); $('panel').scrollTop = 0; $('pClose').focus({ preventScroll: true });\n",
     'los paneles de la nave se abren por el principio'),
    # La pantalla de carga de un viaje sale a los 0,9 s y se iba con el viaje listo, pero aún falta ensayar sus paneles, en negro (paneles.js): salía como
    # un destello entre dos negros. Si no ha llegado a verse, ya no sale; si se ve, se queda hasta que se abre la cortina (`malkevnia:cortina`, fundido.js).
    ('modulos/intro/montaje.js', """  const offListo = M.bus.on('modeready', () => cerrar());
  return () => { offModo?.(); offListo?.(); cerrar(0); };""",
     """  const offListo = M.bus.on('modeready', () => { if (carga && getComputedStyle(carga.el).visibility === 'hidden') cerrar(0); });
  const alAbrir = () => cerrar(); addEventListener('malkevnia:cortina', alAbrir);
  return () => { offModo?.(); offListo?.(); removeEventListener('malkevnia:cortina', alAbrir); cerrar(0); };""",
     'la pantalla de carga de un viaje se queda hasta que se abre la cortina, y no sale si el viaje ya está listo'),
    # Chrome no funde lo que una animación tiene cogido, y esta se quedaba puesta después de acabar: la pantalla de carga desaparecía de golpe.
    ('modulos/intro/carga.js', '.mkc.mkc-tarde{animation:mkc-tarde var(--mkc-retardo,.35s) step-end both}', '.mkc.mkc-tarde{animation:mkc-tarde var(--mkc-retardo,.35s) step-end}',
     'la pantalla de carga se va poco a poco también cuando ha salido con retraso'),
    # Los libros de la biblioteca (entregas/luz-comun, del hilo de la sala de máquinas).
    ('modulos/libreria-3d/libreria-3d.js', """function parchear(mat, modo, uTiempo, holo) {
  mat.onBeforeCompile = sh => {
""",
     """// Los tres lados comparten programa (en Windows cada uno tarda medio segundo en compilarse): cuál es lo dice uCara.
const CARAS = { portada: 0, lomo: 1, cantos: 2 };
function parchear(mat, modo, uTiempo, holo) {
  const uCara = { value: CARAS[modo] };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uCara = uCara;
""",
     'los tres lados de un libro (portada, lomo y cantos) comparten programa: en Windows, cada uno tarda medio segundo en compilarse'),
    ('modulos/libreria-3d/libreria-3d.js', 'attribute vec4 aPortada;${holo ?',
     'attribute vec4 aPortada;\nuniform float uCara;${holo ?',
     'lo mismo: qué lado es'),
    ('modulos/libreria-3d/libreria-3d.js', """  ${modo === 'portada' ? 'vMapUv = mix(aPortada.xy, aPortada.zw, uv);'
    : modo === 'lomo' ? 'vec4 rr = normal.z > 0.5 ? aLomo : aBanda; vMapUv = mix(rr.xy, rr.zw, uv);'
    : 'vMapUv = vec2(uv.x * length(instanceMatrix[0].xyz) / 0.05, uv.y);'}
""",
     """  if (uCara < 0.5) vMapUv = mix(aPortada.xy, aPortada.zw, uv);
  else if (uCara < 1.5) { vec4 rr = normal.z > 0.5 ? aLomo : aBanda; vMapUv = mix(rr.xy, rr.zw, uv); }
  else vMapUv = vec2(uv.x * length(instanceMatrix[0].xyz) / 0.05, uv.y);
""",
     'lo mismo: de dónde sale la imagen de cada lado'),
    ('modulos/libreria-3d/libreria-3d.js', "  mat.customProgramCacheKey = () => `lib3d21-${modo}-${holo ? 'holo' : 'solido'}`;",
     "  mat.customProgramCacheKey = () => `lib3d22-${holo ? 'holo' : 'solido'}`;",
     'lo mismo: una sola clave'),
]
MANIFIESTO = 'artefacto-publicado.json'   # sha256 de cada fichero de la última versión publicada en claude.ai


def huella(p: Path) -> str:
    h = hashlib.sha1()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 16), b''):
            h.update(b)
    return h.hexdigest()[:10]


def copiar_arbol(origen: Path, destino: Path, registro: dict, clave: str):
    n = 0
    for raiz, dirs, ficheros in os.walk(origen):
        dirs[:] = [d for d in dirs if d.lower() not in EXCLUIR_DIR and not d.startswith('.')]
        for f in ficheros:
            p = Path(raiz) / f
            if f.startswith('.') or EXCLUIR_NOMBRE.match(f) or p.suffix.lower() not in PERMITIDAS:
                continue
            rel = p.relative_to(origen)
            d = destino / rel
            d.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, d)
            n += 1
    registro[clave] = {'ficheros': n, 'modificado': time.strftime('%Y-%m-%dT%H:%M:%S', time.localtime(max((Path(r) / f).stat().st_mtime for r, _, fs in os.walk(destino) for f in fs) if n else 0))}
    return n


RELATIVA = re.compile(r"""(?:\bfrom\s*|\bimport\s*\(?\s*|new\s+URL\(\s*)(['"])(\.{1,2}/[^'"$]+)\1""")


def importaciones_rotas(entrada: Path, vistas=None) -> list:
    """Sigue los import relativos (estáticos, dinámicos y new URL(…, import.meta.url)) desde un fichero y
    devuelve los que apuntan a algo que no está en la build. Un módulo a medio subir se queda fuera entero,
    en vez de romperse a bordo."""
    vistas = set() if vistas is None else vistas
    entrada = entrada.resolve()
    if entrada in vistas:
        return []
    vistas.add(entrada)
    if not entrada.exists():
        return [entrada]
    if entrada.suffix not in {'.js', '.mjs'}:
        return []
    texto = re.sub(r'/\*.*?\*/', '', entrada.read_text(encoding='utf-8', errors='replace'), flags=re.S)
    texto = re.sub(r'^\s*//.*$', '', texto, flags=re.M)
    rotas = []
    for m in RELATIVA.finditer(texto):
        rel = m.group(2).split('?')[0].split('#')[0]
        destino = (entrada.parent / rel).resolve()
        if rel.endswith('/') or destino.is_dir():
            if not destino.is_dir():
                rotas.append(destino)
            continue
        if destino.suffix in {'.js', '.mjs'}:
            rotas += importaciones_rotas(destino, vistas)
        elif not destino.exists():
            rotas.append(destino)
    return rotas


def poner_parches(dist: Path, reg: dict):
    """Pone los PARCHES que encajen. Se llama dos veces (con los módulos recién copiados y tras el canon, que cambia
    textos), así que un parche ya puesto no se repite."""
    for fich, mal, bien, motivo in PARCHES:
        f = dist / fich
        if f.exists() and mal in (t := f.read_text(encoding='utf-8')) and bien not in t:
            f.write_text(t.replace(mal, bien), encoding='utf-8')
            reg.setdefault('parches', []).append(fich)
            print(f'  parche en {fich}: {motivo}')


def parchear_index(html: str) -> str:
    """Inserta la capa unificada sin tocar el script de la nave."""
    marca = '<!-- capa unificada -->'
    if marca in html:
        return html
    m = re.search(r'<script type="importmap">.*?</script>', html, re.S)
    if not m:
        sys.exit('index.html de la nave sin importmap: no sé dónde insertar la capa')
    insercion = (f'\n{marca}\n<link rel="stylesheet" href="unificada/estilo.css">\n'
                 '<script type="module" src="unificada/previo.js"></script>\n')
    html = html[:m.end()] + insercion + html[m.end():]
    # documento completo para servirlo fuera del visor de Artifacts (sin modo quirks)
    if not re.match(r'\s*<!doctype', html, re.I):
        cabeza = '<!doctype html>\n<html lang="es">\n'
        if 'name="viewport"' not in html:
            html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">', 1)
        html = cabeza + html + ('\n</html>\n' if '</html>' not in html else '')
    html = html.replace('<title>La Malkevnia</title>', '<title>La Malkevnia</title>\n<meta name="description" content="La nave de Malkev: recorre a pie sus salas (bitácora, Kallax, biblioteca, cine, ordenador de a bordo) y viaja por su universo.">', 1)
    return html


def poner_portada(html: str, ext: str, css: str) -> str:
    """La portada, desde el primer fotograma como se queda: su parte de la hoja de estilo dentro de la página, la barra de carga y la
    lista de sistemas ya puestas, y la ayuda de las pantallas táctiles. Con la capa poniéndolo todo al cargarse, la portada entera y
    el botón EMBARCAR cambiaban de sitio varias veces en los tres primeros segundos."""
    estilo = re.search(r'/\* portada › .*?\*/\n(.*?)/\* ‹ portada \*/', css, re.S)
    html = html.replace('</style>', f'</style>\n<style>\n{estilo[1]}</style>', 1)
    sistemas = [par for ln in ext.splitlines() if not ln.strip().startswith('//') for par in re.findall(r"id:\s*'([^']+)',\s*nombre:\s*'([^']+)'", ln)]
    sistemas.sort(key=lambda s: s[0] != 'iluminacion')          # el orden en que se montan (capa.js)
    lista = ''.join(f'<li data-id="{i}">{n}</li>' for i, n in sistemas)
    html = re.sub(r'<div id="loadStatus"[^>]*>[^<]*</div>', lambda m: f'{m[0]}\n    <div id="mk-carga"><i></i></div>\n    <ul id="mk-carga-lista" aria-label="Sistemas de a bordo">{lista}</ul>', html, count=1)
    tactil, ayuda = re.search(r'const TOUCH = (.+?);\n', html), re.search(r"if \(TOUCH\) \$\('ctrls'\)\.innerHTML = ('[^'\n]+');", html)
    if tactil and ayuda:
        html = html.replace('</dl>', f"</dl>\n    <script>if ({tactil[1]}) document.getElementById('ctrls').innerHTML = {ayuda[1]};</script>", 1)
    return html


ESTATICO = re.compile(r"""(?:^|[;}\s])(?:import|export)\s*(?:[\w$*{][^'"()`;]*?\bfrom\s*)?(['"])([^'"\n]+)\1""", re.M)
# lo que importa por dentro cada pieza de Three que se usa (están en la CDN y desde aquí no se pueden seguir)
DENTRO_DE_THREE = {
    'postprocessing/EffectComposer.js': ['shaders/CopyShader.js', 'postprocessing/ShaderPass.js', 'postprocessing/MaskPass.js', 'postprocessing/Pass.js'],
    'postprocessing/UnrealBloomPass.js': ['shaders/LuminosityHighPassShader.js'],
    'postprocessing/OutputPass.js': ['shaders/OutputShader.js'],
}


def poner_precargas(dist: Path, extensiones: list) -> int:
    """Pide de golpe los módulos del arranque. Sin esto el navegador los descubre por capas (la nave, luego sus módulos, luego
    la capa, luego las extensiones, luego lo que importan ellas) y cada capa espera una ida y vuelta a la red."""
    idx = dist / 'index.html'
    html = idx.read_text(encoding='utf-8')
    m = re.search(r'<script type="importmap">\s*(\{.*?\})\s*</script>', html, re.S)
    mapa = json.loads(m.group(1))['imports']
    vistos, orden = set(), []

    def pedir(ruta, baja):
        if ruta not in vistos:
            vistos.add(ruta)
            orden.append((ruta, baja))
            return True
        return False

    def seguir(raices, baja):
        cola = [r for r in raices if (dist / r).is_file()]
        for r in cola:
            pedir(r, baja)
        while cola:
            f = cola.pop(0)
            t = re.sub(r'^\s*//.*$', '', re.sub(r'/\*.*?\*/', '', (dist / f).read_text(encoding='utf-8', errors='replace'), flags=re.S), flags=re.M)
            for _, e in ESTATICO.findall(t):
                if e.startswith('.'):
                    d = os.path.normpath(os.path.join(os.path.dirname(f), e.split('?')[0]))
                    if (dist / d).is_file() and pedir(d, baja):
                        cola.append(d)
                elif e == 'three':
                    pedir(mapa['three'], baja)
                elif e.startswith('three/addons/'):
                    corto = e[len('three/addons/'):]
                    for c in [corto, *DENTRO_DE_THREE.get(corto, [])]:
                        pedir(mapa['three/addons/'] + c, baja)

    pedir(mapa['three'], False)
    for c in ('postprocessing/EffectComposer.js', 'postprocessing/RenderPass.js', 'postprocessing/UnrealBloomPass.js', 'postprocessing/OutputPass.js'):
        for d in [c, *DENTRO_DE_THREE.get(c, [])]:
            pedir(mapa['three/addons/'] + d, False)
    nave = (dist / 'integracion.js').read_text(encoding='utf-8')
    suyos = [x for x in re.findall(r"load\('([^']+\.js)'\)", nave.split('const STEPS')[0]) if 'controles-moviles' not in x]
    seguir(['unificada/previo.js', 'modulos/rendimiento/rendimiento.js', 'integracion.js', *suyos, 'unificada/capa.js'], False)
    ext = (dist / 'unificada' / 'extensiones.js').read_text(encoding='utf-8')
    entradas = [os.path.normpath(os.path.join('unificada', e)) for ln in ext.splitlines() if not ln.strip().startswith('//') for e in re.findall(r"entrada:\s*'([^']+)'", ln)]
    seguir(entradas, True)
    pedir(mapa['three/addons/'] + 'objects/Reflector.js', True)   # lo importa el espejo del cuerpo a media carga, y en Windows tardaba de 7 a 9 s en llegar
    seguir(['unificada/horno/luz.js'], True)          # la luz rebotada y las fotos de los reflejos, ya hechas
    lineas = ''.join(f'<link rel="modulepreload" href="{r}"{" fetchpriority=" + chr(34) + "low" + chr(34) if baja else ""}>\n' for r, baja in orden)
    html = html[:m.end()] + '\n<!-- módulos del arranque, pedidos de golpe (construir.py) -->\n' + lineas.rstrip('\n') + html[m.end():]
    idx.write_text(html, encoding='utf-8')
    return len(orden)


DATOS_AL_DIA = """// Generado por construir.py: los juegos, de la lista del módulo; las entradas, de la bitácora (posts.json), para que lo último
// que se publique en la web también salga en la consola. Si no se puede leer, vale la lista que trae el módulo.
import { games, posts as fijas } from './datos-base.js';
let posts = fijas;
try {
  const r = await fetch(new URL('../bitacora/posts.json', import.meta.url));
  if (r.ok) {
    const j = await r.json(), extracto = new Map(fijas.map(p => [p.u, p.r]));
    const ruta = u => { const x = new URL(u, 'https://malkevnia.com'); return x.pathname + x.search + x.hash; };   // la consola le pone delante su dominio
    const l = (j.posts || j).filter(p => p?.title && p?.date && p?.url).map(p => { const u = ruta(p.url); return { f: String(p.date).slice(0, 10), t: p.title, u, r: extracto.get(u) || p.description || '', g: p.tags || [] }; });
    if (l.length) posts = l;
  }
} catch (e) { console.warn('ordenador: se queda con las entradas de reserva', e); }
export { games, posts };
export default { games, posts };
"""


# Hacia dónde se mira al aparecer en una sala, si no convence lo que trae el plano de la nave (radianes; 0 mira a −Z, π a +Z).
LLEGADAS = {'biblioteca': 2.15}   # a los libros y al rincón de lectura: mirando recto, en un móvil en vertical no se veía ni una estantería


def huellas(carpeta):
    """sha256 de cada fichero de la carpeta, para saber qué ha cambiado desde la última versión publicada."""
    return {str(p.relative_to(carpeta)): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(carpeta.rglob('*')) if p.is_file()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dist', default=str(AQUI / 'dist'))
    ap.add_argument('--publicar', action='store_true')
    ap.add_argument('--sin-precargas', action='store_true', help='para comparar: deja que el navegador descubra los módulos por capas')
    ap.add_argument('--artefacto', help='copia la build lista para publicarla como Artifact en esta carpeta')
    ap.add_argument('--anotar', metavar='VERSIÓN', help='después de publicar: apunta lo que hay en la carpeta de --artefacto (o «artefacto») como publicado con esa versión')
    a = ap.parse_args()
    if a.anotar:
        ficheros = huellas(Path(a.artefacto or AQUI / 'artefacto'))
        (AQUI / MANIFIESTO).write_text(json.dumps({'version': a.anotar, 'ficheros': ficheros}, indent=0), encoding='utf-8')
        (AQUI / 'artefacto-pendiente.json').unlink(missing_ok=True)
        return print(f'{MANIFIESTO}: {len(ficheros)} ficheros de la versión {a.anotar}')
    dist = Path(a.dist)
    if dist.exists():
        shutil.rmtree(dist)
    dist.mkdir(parents=True)
    reg = {'construida': time.strftime('%Y-%m-%dT%H:%M:%S'), 'piezas': {}}

    # 1. motor de la nave
    for f in ('index.html', 'integracion.js', 'layout.json', 'rooms.json', 'README.md'):
        if (NAVE / f).exists():
            shutil.copy2(NAVE / f, dist / ('nave-README.md' if f == 'README.md' else f))
    if LLEGADAS and (dist / 'layout.json').exists():
        plano = json.loads((dist / 'layout.json').read_text(encoding='utf-8'))
        for r in plano.get('rooms', []):
            if r['id'] in LLEGADAS:
                r['spawn']['yaw'] = LLEGADAS[r['id']]
        (dist / 'layout.json').write_text(json.dumps(plano, ensure_ascii=False, indent=1), encoding='utf-8')
    reg['piezas']['nave-3d'] = {'index.html': huella(NAVE / 'index.html'), 'integracion.js': huella(NAVE / 'integracion.js')}

    # 2. universo y módulos
    copiar_arbol(UNIVERSO, dist / 'universo-3d', reg['piezas'], 'universo-3d')
    for m in sorted(p for p in MODULOS.iterdir() if p.is_dir()):
        if m.name in NO_COPIAR:
            continue
        n = copiar_arbol(m, dist / 'modulos' / m.name, reg['piezas'], m.name)
        if not n:
            shutil.rmtree(dist / 'modulos' / m.name, ignore_errors=True)
            reg['piezas'].pop(m.name, None)

    poner_parches(dist, reg)

    # 3. capa unificada y datos
    for carpeta in ('unificada', 'datos'):
        o = AQUI / carpeta
        for p in o.rglob('*'):
            if p.is_dir() or any(x.startswith('prueba') or x in EXCLUIR_DIR for x in p.relative_to(o).parts[:-1]):
                continue
            if p.suffix.lower() not in {'.js', '.css', '.json'}:
                continue
            d = dist / carpeta / p.relative_to(o)
            d.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, d)
    if not (dist / 'unificada' / 'estilo.css').exists():
        (dist / 'unificada' / 'estilo.css').write_text('/* estilo común: pendiente */\n', encoding='utf-8')
    # filmoteca real: la del hilo del cine (pósters y fotogramas empaquetados en .bin, carga perezosa)
    (dist / 'datos').mkdir(exist_ok=True)
    if (dist / 'modulos' / 'sala-cine' / 'filmoteca.js').exists() and (dist / 'modulos' / 'sala-cine' / 'filmoteca').is_dir():
        puente = ("// Generado por construir.py: filmoteca real de Malkev (la del módulo sala-cine).\n"
                  "import { FILMOTECA, cargarFilmoteca } from '../modulos/sala-cine/filmoteca.js';\n"
                  "export { FILMOTECA };\n"
                  "export const CINE = cargarFilmoteca(new URL('../modulos/sala-cine/filmoteca/', import.meta.url).href);\n")
    else:
        puente = '// Generado por construir.py: sin filmoteca real, la sala usa la de ejemplo.\nexport const FILMOTECA = null;\nexport const CINE = null;\n'
    (dist / 'datos' / 'filmoteca.js').write_text(puente, encoding='utf-8')

    # extensiones sin fichero o a medio subir (otro hilo trabajando): fuera de la lista, sin error en la carga
    ext = dist / 'unificada' / 'extensiones.js'
    reg['extensiones'], reg['omitidas'] = [], {}
    if ext.exists():
        lineas = []
        for ln in ext.read_text(encoding='utf-8').splitlines():
            m = re.search(r"entrada:\s*'([^']+)'", ln)
            if m and not ln.strip().startswith('//'):
                nombre = re.search(r"id:\s*'([^']+)'", ln).group(1)
                # `requiere`: ficheros que el módulo carga con rutas calculadas y que el rastreo no puede ver
                req = re.search(r'requiere:\s*\[([^\]]*)\]', ln)
                pedidos = [m.group(1)] + (re.findall(r"'([^']+)'", req.group(1)) if req else [])
                rotas = []
                for r in pedidos:
                    rotas += importaciones_rotas(dist / 'unificada' / r)
                if rotas:
                    falta = sorted({str(r.relative_to(dist.resolve())) if r.is_relative_to(dist.resolve()) else str(r) for r in rotas})
                    print(f'  extensión omitida: {nombre} (falta {", ".join(falta[:4])}{"…" if len(falta) > 4 else ""})')
                    reg['omitidas'][nombre] = falta
                    ln = '  // (omitida en esta build, falta algún fichero) ' + ln.strip()
                else:
                    reg['extensiones'].append(nombre)
            lineas.append(ln)
        ext.write_text('\n'.join(lineas) + '\n', encoding='utf-8')
        # lo de una extensión omitida no viaja, salvo que otro módulo lo use
        for nombre in reg['omitidas']:
            carpeta = dist / 'modulos' / nombre
            if carpeta.is_dir() and not any(re.search(rf'(modulos|\.\.)/{re.escape(nombre)}/', re.sub(r'^\s*//.*$', '', f.read_text(encoding='utf-8', errors='replace'), flags=re.M))
                                            for f in dist.rglob('*.js') if carpeta not in f.parents):
                shutil.rmtree(carpeta)
                reg['piezas'].pop(nombre, None)

    # 4. index.html con la capa
    idx = dist / 'index.html'
    idx.write_text(parchear_index(idx.read_text(encoding='utf-8')), encoding='utf-8')

    # 4 bis. nombres y textos del canon (lore/10-fe-de-erratas.md): solo cambia la copia construida; lo que no encaje se salta y se avisa
    canon = PF / 'lore' / 'aplicar.py'
    if canon.exists():
        r = subprocess.run([sys.executable, str(canon), str(dist)], capture_output=True, text=True)
        print((r.stdout or '').rstrip() + (f'\n  AVISO, el canon no se ha podido poner: {r.stderr.strip()[-400:]}' if r.returncode else ''))
        reg['canon'] = ((r.stdout or '').splitlines() or ['sin aplicar'])[0]
        poner_parches(dist, reg)

    # el ordenador de a bordo lee la bitácora de posts.json, que en la web sale de la base de datos; su lista fija queda de reserva
    datos = dist / 'modulos' / 'ordenador-abordo' / 'datos-malkevnia.js'
    if datos.exists() and (dist / 'modulos' / 'bitacora' / 'posts.json').exists():
        datos.rename(datos.with_name('datos-base.js'))
        datos.write_text(DATOS_AL_DIA, encoding='utf-8')

    # 4 ter. la portada, entera desde el primer momento; y lo que hace falta para arrancar, pedido de golpe
    idx.write_text(poner_portada(idx.read_text(encoding='utf-8'), ext.read_text(encoding='utf-8'), (dist / 'unificada' / 'estilo.css').read_text(encoding='utf-8')), encoding='utf-8')
    if not a.sin_precargas:
        reg['precargas'] = poner_precargas(dist, reg['extensiones'])

    # 5. versión
    (dist / 'version.json').write_text(json.dumps(reg, ensure_ascii=False, indent=1), encoding='utf-8')
    total = sum(p.stat().st_size for p in dist.rglob('*') if p.is_file())
    nfich = sum(1 for p in dist.rglob('*') if p.is_file())
    print(f'build en {dist}: {nfich} ficheros, {total/1e6:.1f} MB')
    for k, v in reg['piezas'].items():
        print(f'  {k}: {v}')

    if a.publicar:
        destino = COMUN / 'modulos' / 'nave-unificada'
        if destino.exists():
            shutil.rmtree(destino)
        shutil.copytree(dist, destino)
        fuente = COMUN / 'malkevnia-unificada'
        fuente.mkdir(exist_ok=True)
        for f in ('CONTRATO.md', 'README.md', 'construir.py'):
            if (AQUI / f).exists():
                shutil.copy2(AQUI / f, fuente / f)
        for carpeta in ('unificada', 'datos', 'qa', 'humo'):
            if (AQUI / carpeta).exists():
                if (fuente / carpeta).exists():
                    shutil.rmtree(fuente / carpeta)
                shutil.copytree(AQUI / carpeta, fuente / carpeta, ignore=shutil.ignore_patterns('prueba*', 'out*', 'visita-*', 'node_modules', '*.png', '*.txt'))
        print(f'publicada en {destino} y fuente en {fuente}')

    if a.artefacto:
        # se publica como documento completo; la página se llama distinto que la nave sola y lleva la
        # descripción con la que claude.ai la encuentra y la resume (claude:search)
        art = Path(a.artefacto)
        if art.exists():
            shutil.rmtree(art)
        shutil.copytree(dist, art)
        h = (art / 'index.html').read_text(encoding='utf-8')
        buscar = ('Nave espacial en 3D y en primera persona, en español. Se recorre a pie (puente, bitácora, sala de juegos con '
                  'las Kallax, biblioteca, cine, recreativa, máquinas, camarote y esclusa) y desde el puente se viaja por siete '
                  'mundos, se pilota en vuelo libre, se exploran sistemas estelares y se baja a los museos de cada afición.')
        assert len(buscar) < 600
        h = h.replace('<title>La Malkevnia</title>', f'<title>La Malkevnia unificada</title>\n<meta name="claude:search" content="{buscar}">', 1)
        if not re.match(r'\s*<!doctype html>', h, re.I) or 'claude:search' not in h:
            sys.exit('artefacto: index.html no es un documento completo o le falta la descripción')
        (art / 'index.html').write_text(h, encoding='utf-8')
        # qué hay que mandar respecto a la última versión publicada
        ahora = huellas(art)
        previo = json.loads((AQUI / MANIFIESTO).read_text(encoding='utf-8'))['ficheros'] if (AQUI / MANIFIESTO).exists() else {}
        cambian = [k for k, v in ahora.items() if previo.get(k) != v]
        sobran = [k for k in previo if k not in ahora]
        (AQUI / 'artefacto-pendiente.json').write_text(json.dumps({'ficheros': ahora, 'cambian': cambian, 'quitar': sobran}, ensure_ascii=False, indent=1), encoding='utf-8')
        print(f'artefacto en {art}: {len(cambian)} ficheros nuevos o cambiados, {len(sobran)} por quitar (artefacto-pendiente.json)')


if __name__ == '__main__':
    main()
