# Cómo se escribe un capítulo

versión 1.2 · 29 de diciembre de 2026 · con el motor 0.7. El ejemplo que funciona de principio a fin es `capitulos/01-farolillo.js`: cópialo y cambia lo de dentro.

> El guion (`GUION.md`, `GUION-FINAL.md`) destripa la historia. Nada de lo que pasa en un capítulo se le cuenta a Malkev, ni en el chat ni en la descripción de nada: que lo descubra jugando.

Un **sitio** (`CONTRATO-SITIOS.md`) es un lugar: se anda, se toca y no sabe qué se cuenta en él. Un **capítulo** es lo que pasa allí: quién habla, qué se busca, en qué orden y qué queda hecho. El sitio va horneado; el capítulo se escribe encima y no cambia ni un vértice.

## 1. El fichero

`capitulos/NN-id.js`, con el nombre que ya le espera en `capitulos/indice.js` (`02-paciencia.js`, `03-marea.js`, `04-cometa.js`, `06-lirio.js`, `07-errante.js`, `08-duermevela.js`, `09-nana.js`, `10-grulla.js`, `11-linterna.js`, `12-vigia.js`, `13-sextante.js`).

```js
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';

export const capitulo = {
  id: 'paciencia', n: 2, titulo: 'Piedra 1', sonda: 'paciencia', recuerdo: 'paciencia',
  mundo: { nombre: 'Ceniza', donde: 'Mar de Lore · polo norte', aspecto: { … } },     // §6
  sitio: () => import('../sitios/ceniza.js'),                                          // si vive en otra carpeta, su ruta relativa
  luz: new URL('../sitios/ceniza.luz.json', import.meta.url).href,

  async pista(C) { … },                 // a bordo, tras sintonizar su señal: 4–6 frases. Menos de un minuto
  viaje: { charla: [['vega', '…'], …] },// en la Libélula: 3–4 frases, unos 20 s
  preparar(S, { puntos, piezas }) {     // pone lo suyo en el sitio, antes de que se vea
    const sonda = crearSonda(S, 'paciencia', { en: { ...puntos.sonda, ry: 0 } }), gato = ponerGato(S, { en: { … } });
    const recuerdo = crearRecuerdo(S, 'paciencia', { en: { … }, oculto: true });
    return { sonda, gato, recuerdo };   // queda en C.sonda, C.gato y C.cosas
  },
  async jugar(C) { … },                 // el capítulo, por pasos (§3)
  visita(C) { … },                      // cuando se vuelve con todo hecho: la sonda sigue allí y dice algo nuevo cada vez
  async vuelta(C) { … },                // a bordo, al volver: 3–4 frases. El papel y el recuerdo se colocan solos
};
```

En `preparar` **solo cabe lo que se mueve o se toca**: `crearSonda`, `ponerGato`, `crearRecuerdo`, `S.movil`, `S.objeto`, `S.usar`, `S.lamina`, `S.luzViva`, `S.haz`, `S.cada`, `S.sonido`. Con `S.pieza`, `S.luz`, `S.cristal`, `S.sol`, `S.ambiente`, `S.rotulo` y `S.pantalla` salta un error, porque la luz horneada dejaría de casar: eso va en el sitio.

## 2. Hablar

`quien` es `'sonda'`, `'sputnik'`, `'vega'`, `'ada'`, `'tuerca'`, `'pulcro'`, otra sonda (`'nana'`) o `{ nombre, color, voz }` para un vecino. En el sitio, los de a bordo hablan por radio, y Sputnik maúlla solo según cómo empiece su frase.

| | |
|---|---|
| `await C.charla([[quien, texto, o], 1.2, fn, …], { mira })` | Cara a cara: el capitán se para y cada frase espera a que se siga. Un número es un silencio; una función se ejecuta en su sitio (`C => …`, puede ser `async`). La sonda le mira a los ojos salvo con `mira: false` |
| `await C.radio([…])` | Lo mismo de fondo: se sigue andando y las frases pasan solas. Dos radios no se mezclan, y callan mientras hay una charla |
| `const i = await C.elige(quien, texto, ['…', '…'])` | Pregunta al capitán. **Todas las respuestas valen**: cambian lo que se dice, no lo que pasa |
| `C.decir(quien, texto, o)` | Una sola frase |
| `C.aviso(texto)` · `C.lugar(nombre, sub)` | Aviso pequeño; nombre de un sitio |
| `o` | `gesto` (`'si' 'no' 'salto' 'susto' 'saludo'`; gato: `'saludo' 'susto' 'alegria' 'duda'`), `mira` (hacia dónde mira quien habla mientras lo dice), `medio` (lo pequeño junto al nombre: `'desde lo alto'`), `pausa` |

Textos: lo de siempre (`/mnt/project-files/lore/08-estilo.md` y las voces de `02`). Frase de hasta 160 letras, mejor 100; opción, 60; acción de la E, 34; rumbo, 60. Tuteo sin género. Una exclamación como mucho, salvo Pulcro. Primero el dato, el chiste al final y sin explicarlo. Una charla larga son ocho frases. Nada de «gracias» ni «perdón» en boca de Sputnik.

## 3. Por pasos

```js
async jugar(C) {
  C.musica({ raiz: 110, compas: 14.6, acordes: [[-12, 0, 7, 15], …] });
  await C.paso('subir', async () => {
    C.rumbo('Sube por el sendero hasta el faro.');
    C.pistas([[60, 'vega', 'El sendero sale de la plataforma.']]);
    C.deCamino([{ cerca: puntoA, radio: 7, di: [['sonda', '¿Quién anda ahí?']] }]);
    await C.cerca('puerta', 2.6);
  });
  await C.paso('encender', async () => { … }, { hecho: () => piezas.lampara.pon(1), en: { x, y, z, yaw } });
```

- **`C.paso(id, f, { hecho, en })`** se guarda al acabar. Quien vuelve otro día no lo repite: se llama a `hecho(C)`, que deja el sitio **como quedó, de golpe y sin sonido**, y al llegar al primer paso sin dar se levanta el telón con el capitán en `en`. Prueba a retomar por cada paso (§7): es lo que más falla.
- **`C.parte(id, f, { hecho })`**, dentro de un paso, para lo que se puede hacer en cualquier orden: `await C.todo([C.parte('norte', …), C.parte('sur', …)])`. Si hay varias cosas iguales, que no importe por cuál se empiece.
- **`C.rumbo(texto)`** es lo que hay que hacer ahora, siempre a la vista. Nunca «puedes perderte algo»: ni reloj, ni fallo, ni castigo.
- **`C.pistas([[segundos, quien, texto] | [segundos, fn]])`** por si alguien se atasca: la primera insinúa, la última lo dice. Solo cuenta el rato en que el capitán está libre.
- **`C.deCamino([{ cerca, radio, alto, cuando, tras, di }])`** es lo que se dice de paso. **No pongas en fila dos `await C.cerca(…)` en un camino**: quien corre se salta el primero y el capítulo se queda parado. El paso espera solo a lo que de verdad hace falta; lo demás, aquí.
- **`C.aparte(fn)`** pone algo en marcha sin esperarlo.

Esperar: `C.espera(seg)` · `C.cerca(punto, radio, alto)` · `C.lejos(punto, radio)` · `C.zona(id)` · `C.toque({ en, texto, radio, mantener, tol, cuando })` (usarlo una vez) · `C.usa({ en, texto, hacer(C, vez) })` (siempre que se quiera) · `C.mirada(punto, { ang, seg })` (que mire ahí un rato) · `C.quieto(seg, { va(k) })` (que no se mueva) · `C.evento('nombre', d => …)` · `C.hasta(dt => condición)` · `C.todo([…])` · `C.loQueSea([…])` · `C.anima(seg, k => …)`.

Los puntos pueden ser `{ x, y, z }`, un Object3D, `'sonda'` o el nombre de uno de `puntos`. **Mejor `C.hasta(() => piezas.puerta.abierta)` que `C.evento('puerta')`**: si el sitio ya lo traía hecho de otra visita, el aviso no vuelve a sonar.

**Todo lo que esperes tuyo (una promesa del sitio, `gato.ve`, `sonda.encara`) va dentro de `C.vivo(…)`**: si el capitán se va a mitad, el capítulo se queda ahí y no sigue hablando en otra habitación.

`C.vigila(dt => …)` corre cada fotograma y devuelve cómo quitarlo. `C.mira(punto, seg)` gira la vista del capitán: úsalo una vez por capítulo como mucho, para el momento importante.

## 4. Lo que se lleva

- `await C.pliegue()` enseña el papel de tu sonda (dibujo y frase ya están) y lo guarda. Es el momento de abrirle la tapa: `C.toque({ en: sonda…, texto: 'Abrir la tapa' })`, `C.anima(0.8, k => { sonda.tapa = k; })`.
- `C.cosas.recuerdo.grupo.visible = true; await C.coge(C.cosas.recuerdo); C.recuerdo();` Los trece recuerdos están hechos en `historia/recuerdos.js`; si el tuyo se queda corto, dímelo.
- `await C.lee({ titulo, texto, firma, boton, dibujo })` para cualquier otro papel; `dibujo` es un lienzo.

## 5. Guardar

`C.estado` es del capítulo y `S.estado` del sitio: apunta ahí lo que haya que recordar y llama a `C.guarda()` o `S.guardar()`. `C.partida.hecho(id, paso)` dice si algo ya se dio. Nada de `localStorage`.

## 6. El mundo del viaje

`mundo.aspecto` es cómo se ve crecer por la burbuja de la Libélula: `{ a, b, c }` (colores oscuro, medio y claro), `bandas`, `nubes`, `mar`, `hielo` y `luces` de 0 a 1, `anillo` (color o nada) y `aire` (color del halo). Si no es un mundo (un pecio, un cometa, un trozo de papel), pon `mundo.modelo: THREE => Object3D` de radio 1, con materiales sencillos y menos de 8.000 triángulos.

## Capítulos con más de un sitio

Cuando un capítulo no cabe en un solo sitio, en vez de `sitio`, `luz` y `preparar` lleva `sitios`. Se empieza por el primero:

```js
sitios: {
  rodeo:  { nombre: 'El Rodeo', sitio: () => import('../../pecios/rodeo.js'),  luz: new URL('../../pecios/rodeo.luz.json', import.meta.url).href,  preparar(S, sitio) { … } },
  gusano: { nombre: '',         sitio: () => import('../../pecios/gusano.js'), luz: new URL('../../pecios/gusano.luz.json', import.meta.url).href, preparar(S, sitio) { … } },
},
async jugar(C) {
  if (C.donde === 'rodeo') {
    await C.paso('cable', …); C.adelanta('gusano');      // va trayendo el otro mientras se juega en este
    await C.paso('asomarse', …);
    await C.cambia('gusano', { velo: '#0b2a30' });       // funde a ese color, lo monta y lo enseña; `en`: dónde aparece el capitán (si no, en su entrada)
  }
  await C.paso('siete-salas', …);
}
```

- Quien lo deja a medias vuelve al último sitio que pisó, y los `hecho` de los pasos del otro no se llaman: por eso van dentro del `if`.
- `C.puntos`, `C.piezas`, `C.sonda` y `C.gato` pasan a ser los del sitio nuevo. No los guardes en variables antes de `C.cambia`.
- Lo que estuviera esperando en el sitio viejo (vigilantes, radios, toques, pistas) se queda sin despertar. No hay que limpiar nada.
- Cada sitio guarda su propio estado. Se sale desde donde se acabe.

## 7. Probarlo

```
node modulos/historia/pruebas/servir.mjs                                    lo de tu rama y, lo que no esté en ella, de la carpeta común
http://localhost:8123/modulos/historia/capitulo.html?cap=paciencia          se juega
   &limpio=1  desde el principio     &hechos=bajar,espejos  como si esos pasos ya estuvieran     &viaje=1  con la Libélula     &calidad=bajo|medio|alto|ultra
node modulos/historia/pruebas/foto.cjs "…&prueba=1" "/tmp/p-%.png" 960 540 guion.js      una foto por trozo del guion
```

`pruebas/robot.js` juega solo y mucho más deprisa que de verdad: camina con las teclas, usa cosas por su `id`, contesta y apunta todo lo que se dice. `pruebas/c1-farolillo.js` es el del capítulo 1. Antes de darlo por bueno:

1. El robot lo juega entero, de la llegada al último paso, sin un solo error en la consola.
2. **Retomado en cada paso** con `&hechos=…`: el capitán aparece en un sitio con sentido y todo está como se dejó. Lo compara `node pruebas/a-medias.cjs http://localhost:8123 /tmp/medias farolillo:c1-farolillo.js`: juega el capítulo, se apunta cómo está todo al empezar cada paso, vuelve a cada uno y deja una lámina con el antes, el después y lo que ve quien vuelve. Lo que gira solo sale como diferencia y no lo es.
3. Alguien que corre, alguien que se para y alguien que va primero a lo último: ninguno se queda sin poder seguir.
4. Leído del tirón (`R.dicho`): se entiende, ningún texto pasa de su medida y nadie cuenta lo que aún no toca.
5. Con `&calidad=bajo` y en 844 × 390, con el dedo.

## 8. Entregarlo

Copia a `/mnt/project-files/modulos/historia/` tu capítulo y lo que toque de tu sitio (los de ciudades y pecios siguen en su carpeta), y avísame. No toques `motor/`, `historia/`, `personajes/`, `capitulos/indice.js` ni los capítulos de otro: si algo te falta ahí, pídemelo o mándame el parche.

## 9. Lo nuevo del motor en la 0.5

- `S.traslada({ de, a })`: lleva al capitán, en marcha y sin que se note, de un sitio a otro que se ve igual (dos posturas de la misma pieza). El gato va con él. `S.alTrasladar(f)` avisa a lo demás.
- `S.atar(si)`: le para los pies; sigue mirando. `S.vacio(si)`: quita o pone el aire.
- Una caída devuelve al último sitio seguro **también si era un móvil** (se guarda en sus medidas).
- La luz horneada ya no mancha las curvas en sombra, a contraluz o hacia fuera: **vuelve a hornear**. Y la huella no cambia de un navegador a otro.
- Hielo nuevo en `motor/detalle.js`.
- `cuerpo.recorre([puntos], { v, alPasar(i) })`: una sonda va por varios puntos sin pararse (escaleras, senderos). `sonda.ve(p)` sigue siendo recta.
- `M.leer({ dibujo })`: un papel con un lienzo.

## 10. Lo nuevo del motor en la 0.6

- `S.manda(f)` · `S.manda(null)`: los mandos pasan a otra cosa. El capitán ni anda ni gira la cabeza y cada fotograma llama a `f(dt, { x, y, dx, dy })`: `x`, `y` son los de andar (de −1 a 1) y `dx`, `dy`, lo que se ha movido el ratón o el dedo desde la vez anterior, en radianes. Ojo con el signo: en `y`, arriba es positivo (la W da 1); en `dy`, abajo es positivo. La E sigue como siempre. En pausa no se llama; al cambiar de sitio se suelta sola.
- `S.campo(grados, seg)` · `S.campo(null, seg)`: estrecha poco a poco lo que abarca la cámara, y la devuelve. Aguanta los cambios de tamaño de la ventana y se suelta al cambiar de sitio.
- `S.pantalla({ …, mate: { grupo, rugosidad } })`: una pantalla que además recibe la luz del sitio.
- La linterna ya no quema lo que está a menos de un metro.
- Sentarse con la W pulsada no levanta al capitán, y lo que se coge mirando hacia abajo sale de frente (los dos, de Paciencia).
- `mundo.aspecto` (apartado 6): además, `aire: false` si no tiene, `relieve` (0 a 1) y `crateres` (hasta 14). El viaje ya funciona: `capitulo.html?cap=…&viaje=1`.
- `R.sintoniza(dial)` en `pruebas/robot.js`, para llegar desde la radio: `capitulo.html?cuarto=1`.

## 11. Lo nuevo desde la 0.8

- **Un capítulo terminado se vuelve a abrir por su primer sitio**, aunque se acabara en otro.
- **`donde: '…'` en cada sitio de `sitios`**: el renglón que sale bajo el nombre al llegar o al retomar allí. Sin él sale el de `mundo.donde`, que suele hablar del primero.
- **`C.paso(id, f, { en })`**: ponlo siempre que el paso empiece lejos de la entrada. Sin `en`, quien retome justo ahí aparece en la puerta del sitio. `en` es `{ x, y, z, yaw, pitch }`, un nombre de `puntos` o una función; en vez de `yaw` y `pitch` admite **`mira`** (`'sonda'`, la sonda, un punto, un nombre o una función), y se aparece de cara a eso: es lo que conviene si el paso empieza hablando con alguien.
- **Lo que un paso deja sonando o encendido lo repone su `hecho`**: un fondo, la música que tocaba, un interruptor de la nave. Quien juega de seguido no lo echa en falta, y quien vuelve otro día, sí. `C.saltado` dice si se está retomando. La linterna no hay que apuntarla: vuelve como se dejó.
- **`viaje.visita`**: lo que se habla de camino cuando el capítulo ya está hecho y se vuelve a ver a la sonda. Si no se pone, sale una frase suelta de alguien de a bordo.
- **`pagina-capitulos.cjs` va por partes**: `SOLO=marea,linterna node pruebas/pagina-capitulos.cjs …`. En tres a la vez tarda un minuto.
