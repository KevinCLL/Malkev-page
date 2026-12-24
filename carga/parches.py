#!/usr/bin/env python3
"""Los arreglos de la carga, en el formato de construir.py: (fichero, antes, después, por qué).

  python3 carga/parches.py <nave construida>     escribe en carga/parche/ los ficheros cambiados

Los ficheros nuevos (unificada/listos.js, unificada/fundido.js) ya están en carga/parche/ y no se tocan.
"""
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
PARCHES = [
    # --- preguntar por los sombreadores sin parar la página
    ('unificada/previo.js', "import { sinParpadeo, cuadro } from './lienzos.js';\n",
     "import { sinParpadeo, cuadro } from './lienzos.js';\nimport { preguntarSinEsperar } from './listos.js';\nimport { ponerFundido, adelantarViajes } from './fundido.js';\n", ''),
    ('unificada/previo.js', "sinParpadeo();                 // y antes de que nadie cree su lienzo ni pida fotogramas\n",
     "sinParpadeo();                 // y antes de que nadie cree su lienzo ni pida fotogramas\npreguntarSinEsperar();         // ni pregunte si ya está compilado\nponerFundido();\n",
     'Chrome solo lleva la cuenta de 128 programas y la nave pide 160 de golpe'),
    ('unificada/previo.js', "addEventListener('malkevnia:start', () => hito('a bordo'), { once: true });",
     "addEventListener('malkevnia:start', () => { hito('a bordo'); adelantarViajes(); }, { once: true });",
     'lo que solo hace falta en los viajes se descarga paseando'),
    # --- el fundido a negro dura menos y se trabaja mientras tanto
    ('unificada/estilo.css', "html.mk-negro #fade{opacity:1!important}",
     "html #fade[style*=\"opacity: 1\"]{transition-duration:.35s}   /* a negro, deprisa: al otro lado hay un viaje esperando (fundido.js) */\nhtml.mk-negro #fade{opacity:1!important}",
     'a negro en 0,35 s; volver a ver sigue tardando 0,6'),
    ('unificada/capa.js', "import EXTENSIONES from './extensiones.js';\n", "import { oscurecer, aNegro } from './fundido.js';\nimport EXTENSIONES from './extensiones.js';\n", ''),
    ('unificada/capa.js', "const fundido = async v => { const f = $('fade'); if (f) { f.style.opacity = v; await wait(600); } };",
     "const aclarar = async () => { const f = $('fade'); if (f) { f.style.opacity = 0; await wait(600); } };", ''),
    ('unificada/capa.js', "    const sala = N.lastRoom?.id;\n    await fundido(1);\n", "    const sala = N.lastRoom?.id, luz = await oscurecer();\n",
     'los viajes que abre la capa se preparan mientras la nave se oscurece'),
    ('unificada/capa.js', "wrap.style.cssText = 'position:fixed;inset:0;z-index:30;background:#000';", "wrap.style.cssText = 'position:fixed;inset:0;z-index:30;background:#000;opacity:0';   // hasta que esté todo negro", ''),
    ('unificada/capa.js', "      await fundido(1);\n      try { inst?.stop?.(); }", "      await aNegro();\n      try { inst?.stop?.(); }", ''),
    ('unificada/capa.js', "      await fundido(0); N.lock?.();\n", "      await aclarar(); N.lock?.();\n", ''),
    ('unificada/capa.js', "THREE: M.THREE });\n      inst?.start?.();\n", "THREE: M.THREE });\n      await luz.negro; wrap.style.opacity = '';\n      inst?.start?.();\n", ''),
    ('unificada/capa.js', "      await fundido(0); M.showPanel('Sistemas', 'No se pudo abrir'", "      await aclarar(); M.showPanel('Sistemas', 'No se pudo abrir'", ''),
    ('unificada/capa.js', "    await fundido(0);\n  });\n", "    await aclarar();\n  });\n", ''),
    # --- universo
    ('index.html', "  $('fade').style.opacity = 1; await new Promise(r => setTimeout(r, 600));\n  inUniverse = true;", "  const luz = await window.MALKEVNIA_FUNDIDO.oscurecer();\n  inUniverse = true;",
     'el universo se prepara mientras la nave se oscurece'),
    ('index.html', "const wrap = document.createElement('div'); wrap.id = 'uniWrap'; const c = document.createElement('canvas'); wrap.appendChild(c); document.body.appendChild(wrap);\n  const exit = async () => {\n    $('fade').style.opacity = 1; await new Promise(r => setTimeout(r, 600));",
     "const wrap = document.createElement('div'); wrap.id = 'uniWrap'; wrap.style.opacity = 0; const c = document.createElement('canvas'); wrap.appendChild(c); document.body.appendChild(wrap);\n  const exit = async () => {\n    await window.MALKEVNIA_FUNDIDO.aNegro();", ''),
    ('index.html', "await uni.ready; emit('modeready', { mode: 'universo'", "await uni.ready; await luz.negro; wrap.style.opacity = ''; emit('modeready', { mode: 'universo'", ''),
    # --- museos: además, compilados y con el primer fotograma hecho antes de aclarar
    ('integracion.js', "      $('fade').style.opacity = 1; await wait(600);\n      if (document.pointerLockElement) document.exitPointerLock();\n      N.setAway(true); cm()?.setEnabled(false); mode('superficie', id);\n      const wrap = document.createElement('div'); wrap.id = 'surf';",
     "      const luz = await window.MALKEVNIA_FUNDIDO.oscurecer();\n      if (document.pointerLockElement) document.exitPointerLock();\n      N.setAway(true); cm()?.setEnabled(false); mode('superficie', id);\n      const wrap = document.createElement('div'); wrap.id = 'surf'; wrap.style.opacity = 0;",
     'los museos, igual'),
    ('integracion.js', "txt.append(b, h.texto); } });\n      } catch (e)", "txt.append(b, h.texto); } });\n        await ctrl.preparar?.(); await luz.negro; wrap.style.opacity = '';\n      } catch (e)",
     'el museo se compila detrás del fundido: congelaba medio segundo el primer fotograma'),
    ('integracion.js', "        $('fade').style.opacity = 1; await wait(600);\n        try { ctrl.dispose(); } catch {}", "        await window.MALKEVNIA_FUNDIDO.aNegro();\n        try { ctrl.dispose(); } catch {}", ''),
    ('modulos/planetas-hobby/planetas-hobby.js', "  function pausar() { pausado = true;",
     "  /** Compila a la vez y sin parar la página todo lo que se va a ver, pinta un fotograma con el museo entero dentro y espera a que la tarjeta lo termine: lo que se estrena, se estrena a oscuras. */\n"
     "  async function preparar() {\n"
     "    pausar();\n"
     "    const espera = async (ms, falta) => { for (const fin = performance.now() + ms; sup && performance.now() < fin && falta();) await new Promise((r) => setTimeout(r, 8)); };\n"
     "    try {\n"
     "      renderer.setRenderTarget(composer.readBuffer); renderer.compile(sup.scene, camera); renderer.setRenderTarget(null);   // para el mismo tipo de búfer en el que pinta el RenderPass\n"
     "      await espera(8000, () => renderer.info.programs.some((p) => !p.isReady()));\n"
     "      if (sup) {\n"
     "        const fuera = []; sup.scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; fuera.push(o); } });   // también lo que la cámara aún no mira\n"
     "        try { composer.render(0); } finally { for (const o of fuera) o.frustumCulled = true; }\n"
     "        const g = renderer.getContext(), f = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush();\n"
     "        await espera(2000, () => g.clientWaitSync(f, 0, 0) === g.TIMEOUT_EXPIRED); g.deleteSync(f);\n"
     "      }\n"
     "    } catch (e) { console.warn('museo: compilar', e); } finally { renderer.setRenderTarget(null); if (sup) reanudar(); }\n"
     "  }\n"
     "  function pausar() { pausado = true;", ''),
    ('modulos/planetas-hobby/planetas-hobby.js', "hitosEnPantalla, resize, pausar, reanudar, dispose,", "hitosEnPantalla, resize, preparar, pausar, reanudar, dispose,", ''),
    # --- vuelo libre
    ('integracion.js', "      $('fade').style.opacity = 1; await wait(600);\n      if (document.pointerLockElement) document.exitPointerLock();\n      N.setAway(true); cm()?.setEnabled(false); window.AudioNave?.setMuted(true); mode('vuelo');\n      const wrap = document.createElement('div'); wrap.id = 'uniWrap';",
     "      const luz = await window.MALKEVNIA_FUNDIDO.oscurecer();\n      if (document.pointerLockElement) document.exitPointerLock();\n      N.setAway(true); cm()?.setEnabled(false); window.AudioNave?.setMuted(true); mode('vuelo');\n      const wrap = document.createElement('div'); wrap.id = 'uniWrap'; wrap.style.opacity = 0;",
     'el vuelo, igual'),
    ('integracion.js', "        $('fade').style.opacity = 1; await wait(600);\n        try { v?.stop?.(); v?.dispose?.(); } catch {}", "        await window.MALKEVNIA_FUNDIDO.aNegro();\n        try { v?.stop?.(); v?.dispose?.(); } catch {}", ''),
    ('integracion.js', "        emit('modeready', { mode: 'vuelo', id: null, instancia: v });\n        v.start();",
     "        await luz.negro; wrap.style.opacity = '';\n        emit('modeready', { mode: 'vuelo', id: null, instancia: v });\n        v.start(); await v.preparado;   // y lo que los fenómenos hayan metido en la escena, también a oscuras",
     'el vuelo se destapa cuando ya está todo negro y puede moverse'),
    # --- la pantalla de carga de los viajes: solo si de verdad se espera
    ('modulos/intro/montaje.js', "indeterminada: true, retardo: 400 });", "indeterminada: true, retardo: 900 });",
     'el modo empieza ahora medio segundo antes: con 0,4 s asomaba en viajes que se abren enseguida'),
]


def main(nave: Path) -> int:
    textos, fallos = {}, 0
    for fichero, antes, despues, _ in PARCHES:
        t = textos.get(fichero)
        if t is None:
            t = (nave / fichero).read_text(encoding='utf-8')
        if t.count(antes) != 1:
            print(f'NO ENCAJA ({t.count(antes)} veces) {fichero}: {antes[:90]!r}')
            fallos += 1
            continue
        textos[fichero] = t.replace(antes, despues)
    for fichero, t in textos.items():
        d = AQUI / 'parche' / fichero
        d.parent.mkdir(parents=True, exist_ok=True)
        d.write_text(t, encoding='utf-8')
    print(f'{len(PARCHES) - fallos} de {len(PARCHES)} parches en {len(textos)} ficheros')
    return 1 if fallos else 0


if __name__ == '__main__':
    sys.exit(main(Path(sys.argv[1])))
