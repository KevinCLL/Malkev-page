# Probar la nueva malkevnia.com en tu ordenador

Web, nave, bitácora, catálogo y consola del capitán, juntos y con tus datos. Hace falta [Node](https://nodejs.org);
Docker no.

```bash
node probar
```

La primera vez descarga lo que necesita y tarda un par de minutos; después, unos segundos. Al acabar abre
<http://localhost:4480> y enseña la cuenta para entrar en la consola. Se cierra con Ctrl+C.

Solo se ve desde tu ordenador, y no toca malkevnia.com. Lo que escribas, comentes o subas se queda en `probar/datos`.
Ahí se queda también un Node más nuevo si el tuyo no le sirve a la web: lo descarga ella y el de tu sistema no cambia.

Lo que cambies en la consola se ve también a bordo: una entrada en la bitácora, una peli en el cine, un libro en la
biblioteca o un juego en su hueco de la Kallax. Si tienes la nave abierta, recárgala.

Al añadir una peli o una serie, la consola la busca en TMDB y rellena la ficha. Para eso necesita tu clave en
`TMDB_API_KEY`: en PowerShell, `$env:TMDB_API_KEY = 'tu clave'` antes de `node probar`. Los libros y los mangas se buscan
sin clave.

## Si ya tienes el repo y no quieres mover tu rama

```bash
git fetch origin
git worktree add ../Malkevnia-nueva origin/claude/ci-tests-oiy0tm
cd ../Malkevnia-nueva
node probar
```

Para ponerla al día: `git fetch origin && git checkout origin/claude/ci-tests-oiy0tm`, y otra vez `node probar`.

## Opciones

| Opción | Para qué |
| --- | --- |
| `--puerto 5000` | Usar otro puerto |
| `--importar catalogo.sql` | Cargar también las sinopsis y los pósteres que sacan los [importadores](../packages/importadores/README.md) |
| `--de-cero` | Borrar lo que hayas escrito en esta copia y empezar de nuevo |
| `--sin-navegador` | No abrir el navegador al terminar |

## Si algo falla

El mensaje enseña lo último que escribió lo que ha fallado. Los registros completos están en `probar/datos/registros`.
