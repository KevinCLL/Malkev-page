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
NO_COPIAR = {'nave-unificada', 'nave-2.0', 'multijugador'}
# la historia y los sitios que visita: son muchos ficheros de otros hilos, con capítulos a medias. Solo viaja lo que se pide desde su entrada (llevar_historia)
A_PEDIDO = {'historia', 'pecios', 'ciudades'}
# arreglos de una línea que ya se han pedido al hilo del módulo: (fichero de la build, texto roto, texto bueno, motivo).
# En cuanto el módulo trae el suyo, el texto roto deja de aparecer y el parche no hace nada (se puede borrar).
PARCHES = [
    ('three/build/three.module.js', "if ( renderTarget.depthBuffer ) mask |= _gl.DEPTH_BUFFER_BIT;",
     "if ( renderTarget.depthBuffer && ( renderTarget.depthTexture || window.__junta ) ) mask |= _gl.DEPTH_BUFFER_BIT;",
     'con bordes suaves, three juntaba en cada imagen también las muestras de la profundidad, aunque nadie las leyera (window.__junta lo devuelve, para compararlo con pruebas/alterna.cjs)'),
    ('integracion.js', "ctx.onFrame((t, dt) => { cine.update(dt);",
     "ctx.onFrame((t, dt) => { if (cine.mode !== 'proyeccion' && window.Malkevnia.visibilidad?.ve('proyeccion') === false) return; cine.update(dt);",
     'la pantalla del cine se redibujaba y se subía entera (2,7 MB) 30 veces por segundo desde cualquier sala'),
    ('integracion.js', "hint.textContent = 'Escribe órdenes (prueba «ayuda») · Esc para levantarte'; document.body.appendChild(hint);",
     "hint.textContent = 'Escribe órdenes (prueba «ayuda»)' + (N.TOUCH ? '' : ' · Esc para levantarte'); document.body.appendChild(hint);",
     'con el dedo no hay Esc'),
    # Sentado, la pantalla se ve entera en cualquier ventana. En una estrecha se abre el objetivo lo justo, y en vertical además se sube (camera.view corre la
    # imagen sin girar la cámara, como en la butaca del cine): el teclado del móvil tapa la mitad de abajo.
    ('integracion.js', """    const stand = () => {
      if (!seated) return; seated = false; term.blur(); ta.blur(); N.setModal(false); hint.hidden = true; useButton();
    };
""",
     """    const encuadrar = () => {
      const lejos = 1.17, media = Math.tan(camera.fov * Math.PI / 360), zoom = seated ? Math.min(1, media * lejos * innerWidth / innerHeight / .97) : 1;
      const alto = 1.24 * zoom / (2 * media * lejos), suSitio = .5 + zoom * Math.tan(.134) / media / 2, arriba = 100 / innerHeight + alto / 2;
      camera.zoom = zoom; camera.view = seated && innerHeight > innerWidth ? { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: Math.max(0, suSitio - arriba), width: 1, height: 1 } : null; camera.updateProjectionMatrix();
      document.documentElement.toggleAttribute('data-mk-consola', seated);
    };
    addEventListener('resize', () => { if (seated) encuadrar(); });
    const stand = () => {
      if (!seated) return; seated = false; term.blur(); ta.blur(); N.setModal(false); hint.hidden = true; useButton(); encuadrar();
    };
""",
     'en un móvil de pie, la pantalla de la consola se salía por los dos lados y no se podía leer'),
    ('integracion.js', "      N.teleport(r.cx, r.cz - .55, Math.PI); player.pitch = -.06;\n      ta.value = '';",
     "      N.teleport(r.cx, r.cz - .55, Math.PI); player.pitch = -.06; encuadrar();\n      ta.value = '';",
     'lo mismo, al sentarse'),
    ('integracion.js', "term.focus(); hint.hidden = false;\n      cm()?.setButtons([{ id: 'up', label: 'Levantarse', onPress: stand }]);",
     "term.focus(); hint.hidden = false;\n      cm()?.setButtons([{ id: 'up', label: 'Levantarse', onPress: stand }, { id: 'tec', label: 'Teclado', onRelease: () => { ta.blur(); ta.focus({ preventScroll: true }); term.focus(); } }]);",
     'el teclado del móvil solo sale al levantar el dedo: con «Usar», que cuenta al posarlo, no salía nunca'),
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
    ('modulos/ordenador-abordo/ordenador-abordo.js', " piezas con nombre, de 310{/}", " piezas con nombre{/}",
     'dentro de la web el catálogo cambia y ese total era fijo'),
    ('modulos/ordenador-abordo/ordenador-abordo.js', "{o}${games.length} piezas{/}", "{o}${games.length} con nombre{/}",
     'al arrancar, la consola decía 270 piezas y el resto de la nave, 310: son las que tienen nombre'),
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
    # El diario leía la clave del atlas, que lleva la civilización y las lunas: cada vez que se tocaban apuntaba otra vez el mismo mundo, con su aviso.
    ('modulos/logros/montaje.js', "seed: String(v.clave || m.seed), name: m.nombre", "seed: `${m.tipo}--${m.seed}`, name: m.nombre",
     'cada mundo del atlas se apunta una vez en el diario'),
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
    # El motor se montaba de una vez, unos 0,15 s con la página parada. Se suelta entre apartado y apartado, todos antes de que escuche al teclado y al ratón.
    ('index.html', "import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';\n", "import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';\nimport { turno } from './unificada/ritmo.js';\n",
     'el motor se monta por partes'),
    *[('index.html', f"\n{x}\n", f"\nawait turno();\n{x}\n", 'el motor se monta por partes') for x in (
        '/* ---------- Texturas procedurales ---------- */', '/* ---------- Estructura: suelo, techo, paredes ---------- */', '/* ---------- Luces ---------- */', '/* ---------- Exterior: estrellas, nebulosa, planeta ---------- */',
        '/* ---------- Mobiliario por compartimento ---------- */', '// SALA DE MÁQUINAS', '// BITÁCORA', '// BIBLIOTECA', '/* ---------- Jugador ---------- */')],
    ('index.html', "for (const d of DOORS) {\n  const xs =", "for (const d of DOORS) {\n  await turno();\n  const xs =", 'cada puerta pinta sus dos carteles'),
    # El panel se abría desplazado hasta su botón de cerrar: en un móvil tumbado empezaba por la mitad del texto.
    ('index.html', "mobileCtl?.setEnabled(false); $('pClose').focus();\n", "mobileCtl?.setEnabled(false); $('panel').scrollTop = 0; $('pClose').focus({ preventScroll: true });\n",
     'los paneles de la nave se abren por el principio'),
    # Lo que va detrás de la # es para los módulos: miran si ya hay una hoja con sus letras antes de pedírselas a Google.
    ('index.html', '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700&family=Exo+2:wght@300;400;600&family=JetBrains+Mono:wght@400;500;600&family=VT323&display=swap">\n',
     ''.join(f'<link rel="preload" as="font" type="font/woff2" crossorigin href="letras/{x}-latin-wght-normal.woff2">\n' for x in ('orbitron', 'exo-2', 'jetbrains-mono'))
     + '<link rel="stylesheet" data-mx-fuentes href="letras/letras.css#family=Orbitron&Exo+2&VT323">\n',
     'las letras van con la nave: si Google no contestaba, su hoja dejaba la página en blanco hasta 30 s'),
    ('index.html', '<div class="row"><button class="btn" id="go">EMBARCAR</button></div>\n',
     '<div class="row"><button class="btn" id="go">EMBARCAR</button></div>\n    <script>/* El botón se ve antes de que lleguen los módulos. Quien lo pulsa entonces no pierde el clic: lo recoge vigilarEmbarque (unificada/arranque.js) */\n'
     "    { const b = document.getElementById('go'); b.addEventListener('click', b.mkPronto = () => { b.mkRotulo ??= b.textContent; b.setAttribute('aria-busy', 'true'); b.textContent = 'Preparando la nave · 0 %'; }); }</script>\n",
     'quien pulsa EMBARCAR nada más verlo no pierde el clic'),
    ('integracion.js', "await B.loadPosts(M('modulos/bitacora/posts.json'))", "await B.loadPosts(await (await load('unificada/entradas.js')).entradas())",
     'las entradas del blog se bajan una vez: las pide también el ordenador de a bordo'),
    ('index.html', '    <div id="loadStatus" aria-live="polite">Encendiendo sistemas de a bordo…</div>\n',
     """    <script>
    /* Si falta una pieza sin la que la nave no arranca, o el navegador no puede con el 3D, la portada lo dice. Va aquí y no en un módulo porque lo que falla es que los módulos no llegan. */
    {
      const QUE = {
        pieza: ['Falta una pieza de la nave.', ' No ha llegado todo lo que necesita para arrancar. Suele ser cosa de la conexión: prueba otra vez dentro de un momento.'],
        sin3d: ['Este navegador no puede dibujar la nave.', ' Tiene apagado el 3D. En un ordenador se enciende en los ajustes del navegador, en «Sistema», con la aceleración por gráficos. Si ya está encendida, prueba con otro navegador.'],
        viejo: ['Este navegador es demasiado antiguo para la nave.', ' Actualízalo o entra desde otro aparato. En un iPhone se actualiza con el sistema.'],
      };
      const $ = s => document.querySelector(s), nota = setTimeout(() => { if (!window.Malkevnia) $('#loadStatus').textContent = 'La conexión va despacio: la nave sigue llegando…'; }, 15000);
      const averia = motivo => {
        if (window.Malkevnia) return;          // la nave ya está montada: es otra cosa
        removeEventListener('error', mirar, true); clearTimeout(nota);
        const [que, y] = QUE[motivo], p = $('#start .card p'), viejo = $('#go'), boton = viejo.cloneNode(), b = document.createElement('b');
        b.textContent = que; b.style.color = 'var(--text)'; p.setAttribute('role', 'alert'); p.replaceChildren(b, y);
        for (const s of ['#ctrls', '#loadStatus', '#mk-carga', '#mk-carga-lista']) $(s)?.remove();
        boton.removeAttribute('aria-busy'); boton.textContent = 'REINTENTAR'; viejo.replaceWith(boton);
        // Safari da por pedido lo que no llegó y al recargar no lo vuelve a intentar: hay que pedírselo aparte. Si la conexión sigue mal, a los 4 s se recarga igual
        boton.onclick = () => { boton.disabled = true; boton.textContent = 'REINTENTANDO…'; Promise.race([Promise.allSettled([...faltan].map(u => fetch(u, { cache: 'reload' }))), new Promise(ok => setTimeout(ok, 4000))]).then(() => location.reload()); };
      };
      const mirar = e => { if (e.target?.matches?.('script[type=module]:not([src]), script[src^="unificada/"]')) averia('pieza'); else if (/WebGL context/.test(e.message)) averia('sin3d'); };
      addEventListener('error', mirar, true);
      const faltan = new Set(); addEventListener('error', e => { const u = e.target?.src || e.target?.href; if (u) faltan.add(u); }, true);
      // en un Safari de antes de 2023 no arranca ningún módulo, y tampoco avisa
      if (!HTMLScriptElement.supports?.('importmap')) addEventListener('DOMContentLoaded', () => averia('viejo'));
    }
    </script>
    <div id="loadStatus" aria-live="polite">Encendiendo sistemas de a bordo…</div>
""",
     'si la nave no puede arrancar, la portada lo dice y deja reintentar'),
    # Un móvil de 640 px de ancho tumbado no es uno de pie: la ficha va al lado, como en los más anchos. Abajo tapaba media pieza, y su botón quedaba cortado.
    ('modulos/camarote/camarote.js', "const estrecho = () => innerWidth <= 640 ||", "const estrecho = () => innerWidth <= 640 && innerHeight > 480 ||", 'la pieza en la mano, al lado de su ficha'),
    ('modulos/camarote/camarote.js', "@media (max-width:640px){.cmr-ficha{top:auto;", "@media (max-width:640px) and (min-height:481px){.cmr-ficha{top:auto;", 'la ficha, al lado de la pieza'),
    ('modulos/libreria-3d/libreria-3d.js', "@media (max-width:640px){.lib3d-ficha{top:auto;", "@media (max-width:640px) and (min-height:481px){.lib3d-ficha{top:auto;", 'la ficha, al lado del libro'),
    ('modulos/kallax-3d/kallax-3d.js', "@media (max-width:720px){.kx-ui.picking .kx-search{display:none}.kx-card{top:auto;", "@media (max-width:720px) and (min-height:481px){.kx-ui.picking .kx-search{display:none}.kx-card{top:auto;", 'la ficha, al lado de la caja'),
    ('modulos/kallax-3d/kallax-3d.js', "const mobile = !!ui && container.clientWidth <= 720,", "const mobile = !!ui && container.clientWidth <= 720 && container.clientHeight > 480,", 'la caja, al lado de su ficha'),
    ('modulos/sala-maquinas/interfaz.js', "const s = `TURNO DE GUARDIA · ${mm}:${ss}", "const s = `GUARDIA · ${mm}:${ss}", 'en un móvil estrecho el letrero del turno se queda en «GUARDIA» (estilo.css)'),
    ('modulos/sala-maquinas/interfaz.js', "if (pTexto.textContent !== s) { pTexto.textContent = s;", "if (pTexto.lastChild?.data !== s) { pTexto.innerHTML = '<span class=\"smq-turno\">TURNO DE </span>'; pTexto.append(s);",
     'en un móvil estrecho el letrero del turno se queda en «GUARDIA» (estilo.css)'),
    ('modulos/cuerpo-fps/montaje.js', "  const mirarReloj = () => { if (libre() && !cuerpo.presentando) cuerpo.alternarReloj(); };",
     "  let pistaReloj = null; const mirarReloj = () => { if (!libre() || cuerpo.presentando) return; pistaReloj?.remove(); cuerpo.alternarReloj(); };",
     'el aviso que dice cómo mirar el reloj se va al mirarlo: le quedaba encima'),
    ('modulos/cuerpo-fps/montaje.js', "conf.pista = true; guardar(); M.hud?.toast?.(", "conf.pista = true; guardar(); pistaReloj = M.hud?.toast?.(", 'el aviso que dice cómo mirar el reloj se va al mirarlo'),
    ('modulos/rendimiento/rendimiento.js', "const hz = st.tuner?.hz ? ` · pantalla de ${st.tuner.hz} Hz` : '';",
     "const de = window.MALKEVNIA_HERCIOS || st.tuner?.hz, hz = de ? ` · pantalla de ${de} Hz` : '';",
     'En una pantalla de 240 Hz o más se dibuja uno de cada dos o tres pasos (unificada/compas.js), y el panel decía que era de 120 Hz.'),
    ('index.html', "li.position.set(d.cx, DOOR_H + .03, d.cz)", "li.position.set(d.cx, DOOR_H + .02, d.cz)",
     'al pasar por una puerta parpadeaba el marco de arriba: su cara de abajo y la del tabique estaban las dos a 2,30 m'),
    # Los dibujos grandes que se hacen una sola vez, ya acabados: en un móvil, cuando están en la tarjeta, se suelta el lienzo (unificada/memoria.js).
    ('index.html', "t.repeat.set(...rep); t.anisotropy = 4;\n  return t;", "t.repeat.set(...rep); t.anisotropy = 4; globalThis.MALKEVNIA_FIJA?.(t);\n  return t;", 'memoria: los carteles de las puertas'),
    ('modulos/libreria-3d/libreria-3d.js', "for (const p of paginasLomo) p.tex.needsUpdate = true;", "for (const p of paginasLomo) { p.tex.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(p.tex); }", 'memoria: los lomos de los libros'),
    ('modulos/libreria-3d/libreria-3d.js', "t.flipY = img instanceof HTMLImageElement; t.needsUpdate = true; },", "t.flipY = img instanceof HTMLImageElement; t.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(t, true); },",
     'memoria: las portadas pequeñas; sin ellas, el libro que se coge sale con la contraportada hasta que llega la grande'),
    ('modulos/kallax-3d/kallax-3d.js', "this.cola = []; for (const p of this.pages) p.tex.needsUpdate = true;", "this.cola = []; for (const p of this.pages) { p.tex.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(p.tex); }", 'memoria: los lomos de los juegos'),
    ('modulos/camarote/camarote.js', "    if (this.t) this.t.needsUpdate = true;", "    if (this.t) { this.t.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(this.t); }", 'memoria: los papeles y las portadas'),
    ('modulos/camarote/camarote.js', "{ t.image = r[i]; t.needsUpdate = true; }", "{ t.image = r[i]; t.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(t); }", 'memoria: maderas y telas'),
    ('modulos/sala-maquinas/maquinaria.js', "yield* pintarAtlas(c); t.needsUpdate = true; });", "yield* pintarAtlas(c); t.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(t); });", 'memoria: los rótulos de la maquinaria'),
    ('modulos/recreativas/sala-recreativa.js', "const texMarq = texturaDe(lienzoMarq);", "const texMarq = texturaDe(lienzoMarq); globalThis.MALKEVNIA_FIJA?.(texMarq);", 'memoria: las marquesinas'),
    ('modulos/recreativas/sala-recreativa.js', "const artTex = texturaDe(pintarLateral(info, azar));", "const artTex = texturaDe(pintarLateral(info, azar)); globalThis.MALKEVNIA_FIJA?.(artTex);", 'memoria: los costados de las máquinas'),
    ('modulos/recreativas/decorado.js', "const texCarteles = texturaDe(lienzoCarteles);", "const texCarteles = texturaDe(lienzoCarteles); globalThis.MALKEVNIA_FIJA?.(texCarteles);", 'memoria: los carteles de la recreativa'),
    ('modulos/iluminacion/texturas.js', "  t.needsUpdate = true;\n  return t;\n}\n/** Filtrado", "  t.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(t);\n  return t;\n}\n/** Filtrado", 'memoria: paredes, suelos y techos'),
]
MANIFIESTO = 'artefacto-publicado-2.0.json'   # sha256 de cada fichero de la última versión de la 2.0 publicada en claude.ai (artefacto-publicado.json es el de la 1.9.9, otro artifact)
TOPES = {'ficheros': 512, 'bytes': 256 * 2**20, 'tanda': 256, 'bytes_tanda': 64 * 2**20}   # lo que admite una versión de un artifact, y lo que admite cada envío
# De dónde son las letras de letras/, fichero a fichero. En claude.ai solo se garantizan las de unos pocos sitios: allí salen de jsDelivr.
LETRAS = 'https://cdn.jsdelivr.net/npm/@fontsource{}/{}@6.0.0/files/{}'


def letras_de_fuera(texto: str) -> str:
    def sitio(m):
        familia = re.match(r'orbitron|exo-2|jetbrains-mono|vt323', m[2])[0]
        return m[1] + LETRAS.format('' if familia == 'vt323' else '-variable', familia, m[2])
    return re.sub(r'(url\(|href=")(?:letras/)?([\w-]+\.woff2)', sitio, texto)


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
    # las piezas de Three.js que no estén en three/: hay que bajarlas de jsDelivr, con lo que importen ellas
    rotas = [AQUI / 'three' / 'jsm' / x for x in re.findall(r"""['"]three/addons/([\w./-]+\.js)['"]""", texto) if not (AQUI / 'three' / 'jsm' / x).is_file()]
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


def sin_comentarios(texto: str) -> str:
    return re.sub(r'^\s*//.*$', '', re.sub(r'/\*.*?\*/', '', texto, flags=re.S), flags=re.M)


def llevar_historia(dist: Path, reg: dict):
    """La historia de las trece sondas. Sigue los import (también los de import() y new URL) desde modulos/historia/montaje.js y se lleva justo eso, esté
    en la carpeta que esté. De los capítulos, solo los que tienen `listo: true` en capitulos/indice.js: a los demás se les quita el camino, y la radio
    los da por perdidos. Lo que va después de los trece no viaja hasta que están todos. Al final escribe en montaje.js lo que se puede ir trayendo
    cuando el capitán se queda delante del panel."""
    entrada = MODULOS / 'historia' / 'montaje.js'
    if not entrada.is_file():
        return
    base, indice, hechos, capitulos = MODULOS.resolve(), 'historia/capitulos/indice.js', {}, []
    filas = re.findall(r"^\s*\{ id: '.*$", (base / indice).read_text(encoding='utf-8'), re.M)
    reserva = set() if all(re.search(r'\blisto:\s*true\b', f) for f in filas) else {'historia/capitulos/14-casa.js', 'historia/historia/ultima.js'}

    def sin_listo(m):
        listo = re.search(r'\blisto:\s*true\b', m[0])
        if listo:
            capitulos.append(re.search(r"id:\s*'([^']+)'", m[0])[1])
        return m[0] if listo else re.sub(r"carga:\s*\(\)\s*=>\s*import\('[^']+'\)", "carga: () => Promise.reject(new Error('aún no está hecho'))", m[0])

    def pide(r, estaticos=False):
        """Los ficheros de la carpeta de módulos que pide `r`."""
        t, l = sin_comentarios(hechos[r]), []
        for rel in [m[1] for m in ESTATICO.findall(t)] if estaticos else [m[2] for m in RELATIVA.finditer(t)]:
            if rel.startswith('.'):
                l.append(os.path.normpath(os.path.join(os.path.dirname(r), rel.split('?')[0].split('#')[0])))
        return l

    cola = ['historia/montaje.js']
    while cola:
        r = cola.pop(0)
        if r in hechos or r.startswith('..'):
            continue
        origen = base / r
        if (dist / 'modulos' / r).is_file() or not origen.is_file():    # de un módulo de la nave, o falta: lo dirá importaciones_rotas
            continue
        destino = dist / 'modulos' / r
        destino.parent.mkdir(parents=True, exist_ok=True)
        if origen.suffix not in {'.js', '.mjs'}:
            shutil.copy2(origen, destino)
            hechos[r] = ''
            continue
        texto = origen.read_text(encoding='utf-8')
        if r == indice:
            texto = re.sub(r"^\s*\{ id: '.*$", sin_listo, texto, flags=re.M)
        texto = re.sub(r"import\('(\.[^']+)'\)", lambda m: 'Promise.resolve(null)' if os.path.normpath(os.path.join(os.path.dirname(r), m[1])) in reserva else m[0], texto)
        destino.write_text(texto, encoding='utf-8')
        hechos[r] = texto
        cola += pide(r)

    # lo que hace falta para abrir el cuarto, en el orden en que se necesita
    alado, cola = [], ['historia/abordo.js', 'historia/historia/cuarto.js', 'historia/sitios/cuarto.js']
    while cola:
        r = cola.pop(0)
        if r in alado or r not in hechos:
            continue
        alado.append(r)
        if r.endswith('.js'):
            cola += pide(r, True)
            cola += [x for x in pide(r) if x.endswith('.json')] if r.startswith('historia/historia/') else []
    m = dist / 'modulos' / 'historia' / 'montaje.js'
    texto = m.read_text(encoding='utf-8')
    if '[/* construir.py */]' not in texto:
        sys.exit('historia/montaje.js: no encuentro la lista ALADO')
    m.write_text(texto.replace('[/* construir.py */]', json.dumps([os.path.relpath(r, 'historia') if not r.startswith('historia/') else './' + r[9:] for r in alado]), 1), encoding='utf-8')
    reg['piezas']['historia'] = {'ficheros': len(hechos), 'capitulos': capitulos, 'alado': len(alado)}
    print(f'  historia: {len(hechos)} ficheros, capítulos {", ".join(capitulos)}')


def poner_parches(dist: Path, reg: dict) -> set:
    """Pone los PARCHES que encajen y devuelve cuáles. Se llama dos veces (con los módulos recién copiados y tras el canon,
    que cambia textos), así que un parche ya puesto no se repite."""
    puestos = set()
    for n, (fich, mal, bien, motivo) in enumerate(PARCHES):
        f = dist / fich
        if f.exists() and mal in (t := f.read_text(encoding='utf-8')) and bien not in t:
            f.write_text(t.replace(mal, bien), encoding='utf-8')
            reg.setdefault('parches', []).append(fich)
            puestos.add(n)
            print(f'  parche en {fich}: {motivo}')
    return puestos


def parches_perdidos(dist: Path, puestos: set) -> list:
    """Los que no han encontrado su texto: el módulo ha cambiado. Sin este aviso, lo que arreglaban volvía a estropearse sin dar ningún error."""
    perdidos = [n for n in range(len(PARCHES)) if n not in puestos]
    for n in perdidos:
        fich, _, bien, motivo = PARCHES[n]
        f = dist / fich
        ya = f.exists() and bien in f.read_text(encoding='utf-8')
        print(f'  AVISO, parche {"que ya trae el módulo" if ya else "sin sitio"} en {fich}: {motivo}')
    return [f'{PARCHES[n][0]}: {PARCHES[n][3]}' for n in perdidos]


# Qué fichero recibe quien importa cada cosa. Three.js va con la nave, en three/ (la 0.160.0, tal como la sirve jsDelivr): si aquel servidor
# no contestaba, no arrancaba. La caja de cantos redondos es la de la capa, hecha con menos cuentas: sale idéntica.
MAPA = {'three': './three/build/three.module.js',
        'three/addons/geometries/RoundedBoxGeometry.js': './unificada/formas.js',
        'three/addons/': './three/jsm/'}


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
    html = html[:m.start()] + f'<script type="importmap">\n{json.dumps({"imports": MAPA}, separators=(",", ":"))}\n</script>' + insercion + html[m.end():]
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

    def donde(f, e):
        """A qué fichero de la build lleva lo que importa f, por su ruta o por el mapa de módulos."""
        larga = next((k for k in mapa if k.endswith('/') and e.startswith(k)), None)
        r = os.path.join(os.path.dirname(f), e.split('?')[0]) if e.startswith('.') else mapa[e] if e in mapa else mapa[larga] + e[len(larga):] if larga else None
        return os.path.normpath(r) if r and (dist / r).is_file() else None

    def seguir(raices, baja):
        cola = [r for r in raices if (dist / r).is_file()]
        for r in cola:
            pedir(r, baja)
        while cola:
            f = cola.pop(0)
            t = re.sub(r'^\s*//.*$', '', re.sub(r'/\*.*?\*/', '', (dist / f).read_text(encoding='utf-8', errors='replace'), flags=re.S), flags=re.M)
            for _, e in ESTATICO.findall(t):
                d = donde(f, e)
                if d and pedir(d, baja):
                    cola.append(d)

    addons = [mapa['three/addons/'] + f'postprocessing/{x}.js' for x in ('EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass')]
    seguir([os.path.normpath(r) for r in (mapa['three'], *addons)], False)
    nave = (dist / 'integracion.js').read_text(encoding='utf-8')
    suyos = [x for x in re.findall(r"load\('([^']+\.js)'\)", nave.split('const STEPS')[0]) if 'controles-moviles' not in x]
    seguir(['unificada/previo.js', 'modulos/rendimiento/rendimiento.js', 'integracion.js', *suyos, 'unificada/capa.js'], False)
    ext = (dist / 'unificada' / 'extensiones.js').read_text(encoding='utf-8')
    entradas = [os.path.normpath(os.path.join('unificada', e)) for ln in ext.splitlines() if not ln.strip().startswith('//') for e in re.findall(r"entrada:\s*'([^']+)'", ln)]
    seguir(entradas, True)
    seguir(['three/jsm/objects/Reflector.js'], True)   # lo importa el espejo del cuerpo a media carga, y en Windows tardaba de 7 a 9 s en llegar
    seguir(['unificada/horno/luz.js'], True)          # la luz rebotada y las fotos de los reflejos, ya hechas
    lineas = ''.join(f'<link rel="modulepreload" href="{r}"{" fetchpriority=" + chr(34) + "low" + chr(34) if baja else ""}>\n' for r, baja in orden)
    html = html[:m.end()] + '\n<!-- módulos del arranque, pedidos de golpe (construir.py) -->\n' + lineas.rstrip('\n') + html[m.end():]
    idx.write_text(html, encoding='utf-8')
    return len(orden)


# Los ficheros que al cargar usan más de la mitad de lo que traen. Los mide `carga/uso.mjs` (rama claude/project-thread-4ptda8).
CON_PISTA = {
    '.': 'integracion',
    'modulos/bitacora': 'bitacora',
    'modulos/camarote': 'camarote montaje',
    'modulos/civilizaciones': 'civilizaciones',
    'modulos/cuerpo-fps': 'cuerpo-fps montaje vestidor',
    'modulos/historia': 'montaje',
    'modulos/iluminacion': 'comun guardado iluminacion luces montaje motor nave pantalla parches plano postproceso reflejos sombras volumetricos',
    'modulos/kallax-3d': 'kallax-3d',
    'modulos/libreria-3d': 'libreria-3d montaje',
    'modulos/logros': 'logros-malkevnia maqueta montaje vitrina',
    'modulos/mapa-nave': 'mapa-nave',
    'modulos/orbitas': 'almanaque cuerpos holograma kepler mapa montaje secular',
    'modulos/paseo-espacial': 'astronauta esclusa guante',
    'modulos/planetas-procedurales': 'nombres planetas',
    'modulos/recreativas': 'decorado ensayo piezas sala-recreativa',
    'modulos/rendimiento': 'rendimiento',
    'modulos/sala-cine': 'filmoteca sala-cine',
    'modulos/sala-maquinas': 'acabados comun detalle distribucion fluidos interfaz luces maquinaria montaje paneles pantallas reactor sala-maquinas simulacion',
    'modulos/sistemas-estelares': 'montaje',
    'modulos/tripulacion': 'montaje',
    'modulos/tripulacion/modelos': 'gato hologramas robots',
    'unificada': 'adelanto arranque audio capa compas diagnostico enlaces estreno formas grabadora horno hud lienzos listos muestras paneles pausa retoques sano trazos visibilidad',
}


def poner_pista(dist: Path) -> int:
    """Chrome compila cada función la primera vez que se llama, y mientras tanto la página espera. Con esta línea al principio de un fichero
    las compila todas en otro hilo, según lo va recibiendo. En los que se usan poco no se pone: sería compilar de más. Los demás
    navegadores la leen como un comentario."""
    n = 0
    for carpeta, nombres in CON_PISTA.items():
        for nombre in nombres.split():
            f = dist / carpeta / f'{nombre}.js'
            if f.is_file():
                f.write_text('//# allFunctionsCalledOnLoad\n' + f.read_text(encoding='utf-8'), encoding='utf-8')
                n += 1
    return n


DATOS_AL_DIA = """// Generado por construir.py: los juegos, de la lista del módulo; las entradas, de la bitácora (posts.json), para que lo último
// que se publique en la web también salga en la consola. Si no se puede leer, vale la lista que trae el módulo.
import { games, posts as fijas } from './datos-base.js';
import { entradas } from '../../unificada/entradas.js';
let posts = fijas;
try {
  const j = await entradas(), extracto = new Map(fijas.map(p => [p.u, p.r]));
  const ruta = u => { const x = new URL(u, 'https://malkevnia.com'); return x.pathname + x.search + x.hash; };   // la consola le pone delante su dominio
  const l = (j.posts || j).filter(p => p?.title && p?.date && p?.url).map(p => { const u = ruta(p.url); return { f: String(p.date).slice(0, 10), t: p.title, u, r: extracto.get(u) || p.description || '', g: p.tags || [] }; });
  if (l.length) posts = l;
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
    ap.add_argument('--suelta', action='store_true', help='la historia sin juntar, cada módulo en su fichero: para depurar (en un artifact no cabe)')
    ap.add_argument('--artefacto', help='copia la build lista para publicarla como Artifact en esta carpeta')
    ap.add_argument('--titulo', default='La Malkevnia 2.0', help='nombre de la página en el Artifact')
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
        if m.name in NO_COPIAR or m.name in A_PEDIDO:
            continue
        n = copiar_arbol(m, dist / 'modulos' / m.name, reg['piezas'], m.name)
        if not n:
            shutil.rmtree(dist / 'modulos' / m.name, ignore_errors=True)
            reg['piezas'].pop(m.name, None)

    llevar_historia(dist, reg)
    puestos = poner_parches(dist, reg)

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

    for carpeta in ('letras', 'three'):
        shutil.copytree(AQUI / carpeta, dist / carpeta)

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
        puestos |= poner_parches(dist, reg)
    reg['parches_perdidos'] = parches_perdidos(dist, puestos)

    # 4 bis b. la historia, en pocos ficheros: sueltos no caben en un artifact (empaqueta.py)
    if 'historia' in reg['piezas'] and not a.suelta:
        sys.dont_write_bytecode = True
        from empaqueta import empaquetar
        reg['piezas']['historia']['junta'] = j = empaquetar(dist)
        rotas = importaciones_rotas(dist / 'modulos' / 'historia' / 'montaje.js')
        if rotas:
            sys.exit('empaqueta.py ha dejado fuera ' + ', '.join(str(r) for r in rotas[:5]))
        print(f"  historia: {j['módulos']} módulos juntados en {j['quedan']} ficheros")

    # el ordenador de a bordo lee la bitácora de posts.json, que en la web sale de la base de datos; su lista fija queda de reserva
    datos = dist / 'modulos' / 'ordenador-abordo' / 'datos-malkevnia.js'
    if datos.exists() and (dist / 'modulos' / 'bitacora' / 'posts.json').exists():
        datos.rename(datos.with_name('datos-base.js'))
        datos.write_text(DATOS_AL_DIA, encoding='utf-8')

    # 4 ter. la portada, entera desde el primer momento; y lo que hace falta para arrancar, pedido de golpe
    idx.write_text(poner_portada(idx.read_text(encoding='utf-8'), ext.read_text(encoding='utf-8'), (dist / 'unificada' / 'estilo.css').read_text(encoding='utf-8')), encoding='utf-8')
    if not a.sin_precargas:
        reg['precargas'] = poner_precargas(dist, reg['extensiones'])
    reg['con_pista'] = poner_pista(dist)

    # 4 quater. la huella del código: con ella recuerda la nave qué paneles ha ensayado ya (unificada/paneles.js). Si cambia algo, los ensaya otra vez
    pan = dist / 'unificada' / 'paneles.js'
    texto = pan.read_text(encoding='utf-8')
    if "HUELLA = ''" not in texto:
        sys.exit("paneles.js: no encuentro HUELLA = ''")
    codigo = ''.join(f'{k} {v}\n' for k, v in huellas(dist).items() if k.endswith(('.js', '.css', '.html')))
    pan.write_text(texto.replace("HUELLA = ''", f"HUELLA = '{hashlib.sha256(codigo.encode()).hexdigest()[:12]}'", 1), encoding='utf-8')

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
        for carpeta in ('unificada', 'letras', 'three', 'datos', 'qa', 'humo'):
            if (AQUI / carpeta).exists():
                if (fuente / carpeta).exists():
                    shutil.rmtree(fuente / carpeta)
                shutil.copytree(AQUI / carpeta, fuente / carpeta, ignore=shutil.ignore_patterns('prueba*', 'out*', 'visita-*', 'node_modules', '*.png', '*.txt'))
        print(f'publicada en {destino} y fuente en {fuente}')

    if a.artefacto:
        # se publica como documento completo; la página lleva su propio nombre, para no confundirla con la de la 1.9.9, y la
        # descripción con la que claude.ai la encuentra y la resume (claude:search)
        art = Path(a.artefacto)
        if art.exists():
            shutil.rmtree(art)
        shutil.copytree(dist, art)
        h = (art / 'index.html').read_text(encoding='utf-8')
        buscar = ('Nave espacial en 3D y en primera persona, en español. Se recorre a pie (puente, bitácora, sala de juegos con '
                  'las Kallax, biblioteca, cine, recreativa, máquinas, camarote y esclusa) y desde el puente se viaja por siete '
                  'mundos, se pilota en vuelo libre, se exploran sistemas estelares y se baja a los museos de cada afición. Lleva dentro '
                  'una aventura tranquila, a pie, sin combate y sin poder perder: encontrar trece sondas perdidas.')
        assert len(buscar) < 600
        h = h.replace('<title>La Malkevnia</title>', f'<title>{a.titulo}</title>\n<meta name="claude:search" content="{buscar}">', 1)
        if not re.match(r'\s*<!doctype html>', h, re.I) or 'claude:search' not in h:
            sys.exit('artefacto: index.html no es un documento completo o le falta la descripción')
        (art / 'index.html').write_text(letras_de_fuera(h), encoding='utf-8')
        hoja = art / 'letras' / 'letras.css'
        hoja.write_text(letras_de_fuera(hoja.read_text(encoding='utf-8')), encoding='utf-8')
        for f in hoja.parent.glob('*.woff2'):
            f.unlink()
        # qué hay que mandar respecto a la última versión publicada
        ahora = huellas(art)
        previo = json.loads((AQUI / MANIFIESTO).read_text(encoding='utf-8'))['ficheros'] if (AQUI / MANIFIESTO).exists() else {}
        cambian = [k for k, v in ahora.items() if previo.get(k) != v]
        sobran = [k for k in previo if k not in ahora]
        pesa = {k: (art / k).stat().st_size for k in ahora}
        if len(ahora) > TOPES['ficheros'] or sum(pesa.values()) > TOPES['bytes']:
            sys.exit(f"artefacto: {len(ahora)} ficheros y {sum(pesa.values()) / 1e6:.0f} MB no caben en un artifact (tope: {TOPES['ficheros']} y {TOPES['bytes'] / 1e6:.0f} MB)")
        # en envíos que publish_files admita, con index.html en el primero, que es el que hace falta para crearlo. Entre envío y envío la página está a medias
        tandas, van = [[]], 0
        for k in sorted(cambian, key=lambda k: k != 'index.html'):
            if len(tandas[-1]) == TOPES['tanda'] or van + pesa[k] > TOPES['bytes_tanda']:
                tandas.append([])
                van = 0
            tandas[-1].append({'as': k, 'path': str((art / k).resolve())})
            van += pesa[k]
        (AQUI / 'artefacto-pendiente.json').write_text(json.dumps({'ficheros': ahora, 'cambian': cambian, 'quitar': sobran, 'tandas': tandas}, ensure_ascii=False, indent=1), encoding='utf-8')
        print(f"artefacto en {art}: {len(ahora)} ficheros de los {TOPES['ficheros']} que caben, {sum(pesa.values()) / 1e6:.1f} MB; {len(cambian)} nuevos o cambiados, en {len(tandas)} envíos ({', '.join(str(len(t)) for t in tandas)}), y {len(sobran)} por quitar (artefacto-pendiente.json)")


if __name__ == '__main__':
    main()
