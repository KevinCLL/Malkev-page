"""empaqueta.py · Junta los módulos de la historia en pocos ficheros: uno con lo común, uno por capítulo y alguno más. Lo llama construir.py al final.

Por qué: una versión de un artifact de claude.ai admite 512 ficheros, y la nave con los trece capítulos sueltos son más de 700. Además, así se piden menos al
abrirse. En modulos/historia/, pecios/ y ciudades/ no cambia nada: se sigue escribiendo cada módulo en su fichero.

Cómo queda. Un paquete ocupa el sitio de su módulo principal (el del capítulo 7, capitulos/07-errante.js) y lleva dentro los suyos, cada uno en una función que se
hace la primera vez que alguien lo pide, una sola vez y después de los que necesita: como un módulo de verdad. Los import pasan a pedirse a esa lista, y
las direcciones de `new URL('./x.json', import.meta.url)` se
escriben desde el sitio del paquete, así que los .json y los otros hilos se encuentran igual.

Lo que no se junta:
  · lo que pide la nave antes de entrar (montaje.js, cuaderno.js y lo que ellos importan);
  · lo que abre un hilo aparte (`new URL('./x.js', import.meta.url)`): sigue en su fichero, con lo que importe metido dentro. Si la página también lo pide
    (`import('./x.js')`, para cuando no hay otro hilo), va además en el paquete de quien lo pide: así, si se corta la red de camino a un sitio, se abre igual.

Solo entiende las formas de import y export que se usan aquí. Si encuentra otra, para la construcción y dice en qué fichero; con --suelta se monta sin juntar."""
import json, os, re
from pathlib import Path

CARPETAS = ('historia', 'pecios', 'ciudades')
SUELTOS = ('historia/montaje.js', 'historia/cuaderno.js')                                   # con lo que importen
COMUN, DENTRO = 'historia/abordo.js', ('historia/historia/cuarto.js', 'historia/sitios/cuarto.js')   # el paquete de abrir el cuarto: abordo.js y estos, con lo que importen
VIAJE = 'historia/sitios/viaje.js'                                                         # se abre antes que cualquier capítulo: aquí va lo que usan varios
FICHA = re.compile(r"""(?P<nada>\s+|//[^\n]*|/\*[\s\S]*?\*/)|(?P<cadena>'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*")|(?P<palabra>[\w$]+)|(?P<signo>[\s\S])""")
PLANTILLA = re.compile(r'(?:[^`\\$]|\\[\s\S]|\$(?!\{))*')
REGEX = re.compile(r'/(?:[^/\\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+/[a-z]*')
ANTES_DE_REGEX = set('( , = : [ ! & | ? { ; + - * % ~ ^ < >'.split()) | set('return typeof case in of delete void throw new else do instanceof yield await'.split()) | {''}


class NoSe(Exception):
    pass


def fichas(t: str) -> list:
    """(inicio, fin, texto, hondura) de cada palabra, cadena y signo de un módulo, sin los comentarios ni el texto de las plantillas."""
    i, n, pila, previa, l = 0, len(t), [], '', []
    while i < n:
        m = FICHA.match(t, i)
        x, j = m[0], m.end()
        if m.lastgroup == 'nada':
            i = j
            continue
        if x == '/' and previa in ANTES_DE_REGEX and (r := REGEX.match(t, i)):
            x, j = '/regex/', r.end()
        if x == '`' or (x == '}' and pila and pila[-1] == '`'):          # una plantilla, o lo que sigue de ella tras un ${…}
            if x == '}':
                pila.pop()
            j = PLANTILLA.match(t, i + 1).end()
            if t.startswith('${', j):
                pila.append('`')
                i, previa = j + 2, '('
                continue
            l.append((i, j + 1, '`', len(pila)))
            i, previa = j + 1, '`'
            continue
        if x in ')]}':
            if not pila:
                raise NoSe(f'sobra un {x}')
            pila.pop()
        l.append((i, j, x, len(pila)))
        if x in '([{':
            pila.append(x)
        previa = 'n' if x in '+-' and l[-2:-1] and l[-2][2] == x and l[-2][1] == i else x      # a++ / b es una división
        i = j
    if pila:
        raise NoSe('queda algo sin cerrar')
    return l


def lee(t: str) -> dict:
    """Los import y los export de un módulo, con el sitio que ocupan."""
    F = fichas(t) + [(len(t), len(t), '', 0)] * 6
    M = {'texto': t, 'trae': [], 'saca': {}, 'pide': [], 'junto': [], 'url': [], 'quita': []}
    # trae: (de dónde, [(nombre, aquí)] o el de un import * as) · pide: import('…') · junto: new URL('…', import.meta.url) · url: import.meta.url de otra manera
    for a, (i, j, x, h) in enumerate(F):
        prev = F[a - 1][2] if a else ''
        if prev == '.' or x not in ('import', 'export'):
            continue
        s = F[a + 1][2]
        if x == 'import' and s == '(':
            if F[a + 2][2][:1] not in ('"', "'") or F[a + 3][2] != ')':
                raise NoSe('un import() con la dirección calculada')
            M['pide'].append((i, F[a + 3][1], F[a + 2][2][1:-1]))
        elif x == 'import' and s == '.':
            if [f[2] for f in F[a + 2:a + 5]] != ['meta', '.', 'url']:
                raise NoSe('import.meta sin .url')
            if prev == ',' and F[a - 3][2] == '(' and F[a - 4][2] == 'URL' and F[a - 2][2][1:2] == '.':
                M['junto'].append((F[a - 2][0], F[a - 2][1], F[a - 2][2][1:-1]))
            else:
                M['url'].append((i, F[a + 4][1]))
        elif h:
            raise NoSe(f'{x} dentro de algo')
        elif x == 'import':
            b = a + 1
            while F[b][2][:1] not in ('"', "'"):
                b += 1
                if b - a > 400 or not F[b][2]:
                    raise NoSe('un import que no acaba')
            p, de = [f[2] for f in F[a + 1:b]], F[b][2][1:-1]
            if not p:
                que = []
            elif p[0] == '*' and p[1] == 'as' and p[3:] == ['from']:
                que = p[2]
            elif p[0] == '{' and p[-2:] == ['}', 'from']:
                que = nombres(p[1:-2])
            else:
                raise NoSe('un import ' + ' '.join(p))
            fin = F[b + 1][1] if F[b + 1][2] == ';' else F[b][1]
            M['trae'].append((de, que))
            M['quita'].append((i, fin, ''))
        elif s == '{':
            b = a + 2
            while F[b][2] != '}':
                b += 1
            if F[b + 1][2] == 'from':
                raise NoSe('un export … from')
            for de, como in nombres([f[2] for f in F[a + 2:b]]):
                M['saca'][como] = de
            M['quita'].append((i, F[b + 1][1] if F[b + 1][2] == ';' else F[b][1], ''))
        else:
            b, defecto = a + 1, s == 'default'
            b += defecto
            quita = (i, F[b][0], '')
            if F[b][2] == 'const' and not defecto:
                b += 1
                while True:                                             # los nombres de una lista: a = 1, b = 2;
                    if not re.fullmatch(r'[\w$]+', F[b][2]):
                        raise NoSe('un export const desarmado')
                    M['saca'][F[b][2]] = F[b][2]
                    while F[b][2] and not (F[b][3] == 0 and F[b][2] in (',', ';', 'export', 'import', 'const', 'let')):
                        b += 1
                    if F[b][2] != ',':
                        break
                    b += 1
            else:
                b += F[b][2] == 'async'
                if F[b][2] not in ('function', 'class'):
                    if not defecto:
                        raise NoSe(f'un export {F[b][2]}')
                    nombre = ''
                else:
                    b += 1
                    b += F[b][2] == '*'
                    nombre = F[b][2] if re.fullmatch(r'[\w$]+', F[b][2]) and F[b][2] != 'extends' else ''
                if not nombre and not defecto:
                    raise NoSe('un export sin nombre')
                if not nombre:
                    quita, nombre = (quita[0], quita[1], 'const $def$ = '), '$def$'
                M['saca']['default' if defecto else nombre] = nombre
            M['quita'].append(quita)
    variables = {F[a + 1][2] for a, f in enumerate(F[:-6]) if f[2] in ('let', 'var') and f[3] == 0}
    if variables & set(M['saca'].values()):
        raise NoSe(f'saca un let ({", ".join(variables & set(M["saca"].values()))}): lo que cambie después no lo verían los demás')
    return M


def nombres(p: list) -> list:
    """{ a, b as c } → [('a', 'a'), ('b', 'c')]"""
    l = [x.split() for x in ' '.join(p).split(',') if x.strip()]
    if any(len(x) not in (1, 3) or (len(x) == 3 and x[1] != 'as') for x in l):
        raise NoSe('una lista de nombres ' + ' '.join(p))
    return [(x[0], x[-1]) for x in l]


def empaquetar(dist: Path) -> dict:
    raiz = Path(dist) / 'modulos'
    M = {}
    for c in CARPETAS:
        for f in sorted((raiz / c).rglob('*.js')):
            r = f.relative_to(raiz).as_posix()
            try:
                M[r] = lee(f.read_text(encoding='utf-8'))
            except NoSe as e:
                if r not in SUELTOS and not r.endswith('-hilo.js'):
                    raise SystemExit(f'empaqueta.py: en {r} hay {e}, y no sé juntarlo (con --suelta se monta sin juntar)')
                M[r] = None
    antes = len(M)
    ab = lambda r, x: os.path.normpath(os.path.join(os.path.dirname(r), x)).replace(os.sep, '/')
    rel = lambda de, a: (lambda x: x if x.startswith('.') else './' + x)(os.path.relpath(a, os.path.dirname(de)).replace(os.sep, '/'))
    # a los que pone un import calculado no se les mira por dentro: van sueltos, y sus import normales se leen con la expresión de siempre
    fijos = lambda r: [ab(r, x) for x, _ in M[r]['trae'] if x.startswith('.')] if M[r] else \
        [ab(r, x) for x in re.findall(r"""(?:^|[;}\s])import\s*(?:[\w$*{][^'"()`;]*?\bfrom\s*)?['"](\.[^'"\n]+)['"]""", (raiz / r).read_text(encoding='utf-8'), re.M)]
    pide = lambda r: [ab(r, x) for _, _, x in M[r]['pide'] if x.startswith('.')] if M[r] else []

    def cierre(l):
        v, cola = [], list(l)
        while cola:
            r = cola.pop(0)
            if r in M and r not in v:
                v.append(r)
                cola += fijos(r)
        return v

    # ——— quién va con quién ———
    sueltos = set(cierre(SUELTOS))
    comun = [r for r in cierre((COMUN, *DENTRO)) if r not in sueltos]
    hilos = sorted({ab(r, x) for r in M if M[r] for _, _, x in M[r]['junto'] if x.endswith('.js')} & set(M))
    grupos = {}
    for g in sorted({x for r in comun for x in pide(r)} - set(comun) - sueltos):
        if g not in M:
            continue
        l, cola = [], [g]
        while cola:
            for r in cierre([cola.pop(0)]):
                if r in l or r in comun or r in sueltos:
                    continue
                l.append(r)
                cola += pide(r)
        grupos[g] = l
    usan = {}
    for g, l in grupos.items():
        for r in l:
            usan.setdefault(r, set()).add(g)
    for r, u in usan.items():                                           # uno que ya lleva a otro entero no cuenta: lo suyo va con el otro
        de = [g for g in u if all(g in grupos[x] for x in u)]
        if len(u) > 1 and de:
            usan[r] = {de[0]}
    paquetes = {COMUN: comun, **{g: [r for r in l if usan[r] == {g}] for g, l in grupos.items()}}
    # lo que usan varios: si solo lo piden los que tienen su sitio en pecios/ o en ciudades/, en el varios.js de esa carpeta; si no, con el viaje
    for r in [r for l in grupos.values() for r in l if len(usan[r]) > 1]:
        c = r.split('/')[0]
        casa = {g for g, l in grupos.items() if any(x.startswith(c + '/') and usan[x] == {g} for x in l)}
        p = f'{c}/varios.js' if c != 'historia' and usan[r] <= casa else VIAJE if VIAJE in grupos else COMUN
        if r not in paquetes.setdefault(p, []):
            paquetes[p].append(r)
    esta = {r: p for p, l in paquetes.items() for r in l}
    if any(p.endswith('/varios.js') and p in M for p in paquetes) or any(g not in esta or esta[g] != g for g in grupos):
        raise SystemExit('empaqueta.py: un paquete no puede ocupar su sitio')

    # ——— se escriben ———
    def funcion(r, p, dentro, fuera):
        """El módulo `r` metido en una función. `dentro`: los que se piden a la lista; los demás, a `fuera` (three y los de la nave), que importa el paquete."""
        m, cab, t = M[r], [], M[r]['texto']
        for de, que in m['trae']:
            x = ab(r, de) if de.startswith('.') else de
            v = f"$pide$('{x}')" if x in dentro else fuera.setdefault(rel(p, x) if de.startswith('.') else x, f'$fuera{len(fuera)}$')
            if isinstance(que, str):
                cab.append(f'const {que} = {v};')
            elif que:
                cab.append('const { ' + ', '.join(a if a == b else f'{a}: {b}' for a, b in que) + f' }} = {v};')
            elif x in dentro:
                cab.append(v + ';')
        cambios = list(m['quita']) + [(i, j, '$url$') for i, j in m['url']] + [(i, j, f"'{rel(p, ab(r, x))}'") for i, j, x in m['junto']]
        for i, j, x in m['pide']:
            d = ab(r, x) if x.startswith('.') else x
            cambios.append((i, j, f"import('{rel(p, d) if x.startswith('.') else x}')" if d not in esta or p not in paquetes else
                            f"Promise.resolve().then(() => $pide$('{d}'))" if esta[d] == p else f"import('{rel(p, esta[d])}').then(() => $pide$('{d}'))"))
        for i, j, x in sorted(cambios, reverse=True):
            t = t[:i] + x + t[j:]
        return (f"$hay$['{r}'] = (($url$) => {{ {' '.join(cab)}\n{t.strip()}\nreturn {{ "
                + ', '.join(k if k == v else f'{k}: {v}' for k, v in sorted(m['saca'].items())) + ' };\n});\n')

    def lista(p):
        return (f"const $hay$ = {{}}, $hechos$ = {{}}, $base$ = new URL('{os.path.relpath('.', os.path.dirname(p)).replace(os.sep, '/')}/', import.meta.url).href,\n"
                "  $pide$ = r => $hechos$[r] || ($hechos$[r] = $hay$[r]($base$ + r));\n")

    def ofrece(r):
        s = sorted(M[r]['saca'])
        return (f"export const {{ {', '.join(x for x in s if x != 'default')} }} = $pide$('{r}');\n" if set(s) - {'default'} else f"$pide$('{r}');\n") + (f"export default $pide$('{r}').default;\n" if 'default' in s else '')

    escritos = {}
    for p, l in paquetes.items():
        fuera, dentro = {}, set(esta)
        cuerpo = '\n'.join(funcion(r, p, dentro, fuera) for r in l)
        otros = sorted({esta[x] for r in l for x in fijos(r) if x in esta} - {p, COMUN})
        nota = f"// Montado por empaqueta.py, no se edita: {len(l)} módulos de la historia en un fichero ({', '.join(l[:3])}{'…' if len(l) > 3 else ''})\n"
        cab = ''.join(f"import * as {v} from '{k}';\n" for k, v in fuera.items())
        if p == COMUN:
            escritos[p] = nota + cab + lista(p) + 'export { $hay$, $pide$ };\n\n' + cuerpo + '\n' + ofrece(COMUN)
        else:
            escritos[p] = nota + f"import {{ $hay$, $pide$ }} from '{rel(p, COMUN)}';\n" + ''.join(f"import '{rel(p, x)}';\n" for x in otros) + cab + '\n' + cuerpo
    for h in hilos:
        l = cierre([h])
        if len(l) < 2 or not M[h]:
            continue                                                    # va tal cual
        fuera = {}
        cuerpo = '\n'.join(funcion(r, h, set(l), fuera) for r in l)
        escritos[h] = f"// Montado por empaqueta.py, no se edita: lo que hace un hilo aparte, con todo lo que necesita ({', '.join(l)})\n" + \
            ''.join(f"import * as {v} from '{k}';\n" for k, v in fuera.items()) + lista(h) + '\n' + cuerpo + '\n' + ofrece(h)
    for r in M:
        if r not in sueltos and r not in hilos:
            (raiz / r).unlink()
    for p, t in escritos.items():
        (raiz / p).parent.mkdir(parents=True, exist_ok=True)
        (raiz / p).write_text(t, encoding='utf-8')

    # lo que se va trayendo delante del panel: los paquetes, y lo demás como estaba
    m = raiz / 'historia' / 'montaje.js'
    t = m.read_text(encoding='utf-8')
    a = re.search(r'const ALADO = (\[[^\]]*\]);', t)
    if not a:
        raise SystemExit('empaqueta.py: no encuentro la lista ALADO en montaje.js')
    nueva = []
    for x in json.loads(a[1]):
        r = ab('historia/montaje.js', x)
        x = rel('historia/montaje.js', esta.get(r, r))
        if x not in nueva:
            nueva.append(x)
    m.write_text(t[:a.start(1)] + json.dumps(nueva) + t[a.end(1):], encoding='utf-8')
    return {'módulos': antes, 'quedan': len(list(f for c in CARPETAS for f in (raiz / c).rglob('*.js'))),
            'paquetes': {p: [len(l), round(len(escritos[p].encode()) / 1024)] for p, l in paquetes.items()}, 'hilos': hilos}


if __name__ == '__main__':
    import sys
    print(json.dumps(empaquetar(Path(sys.argv[1])), ensure_ascii=False, indent=1))
