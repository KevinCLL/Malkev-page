# fotos.py <carpeta de PNG a 1600x900>: elige la toma buena de cada mundo. Para la demo saca foto y miniatura (demo/fotos/); para la nave,
# la foto que acompaña a la carga y una lámina con todas las miniaturas (fotos/). El orden es el de DESTINOS en montaje.js.
import sys, os; from PIL import Image
S = sys.argv[1]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fotos'); os.makedirs(D, exist_ok=True)
T = { 'vergel--rocio': 'c', 'pantanoso--micelio': 'b', 'desertico--oasis': 'a', 'archipielago--atolon': 'a', 'volcanico--tizon': 'b', 'helado--ventisquero': 'a', 'tundra--pino': 'b', 'gaseoso--gigante': 'a', 'diamante--prisma': 'a', 'oro--tesoro': 'a', 'mercurio--luna-roja': 'a', 'ecumenopolis--malkevnia': 'b', 'tablero--malkevnia': 'a', 'cristalino--malkevnia': 'a', 'tinta--malkevnia': 'b', 'maquina--laton': 'b', 'pixelado--malkevnia': 'a' }
t = 0
for k, v in T.items():
    im = Image.open(f'{S}/{k}-{v}.png').convert('RGB'); im.save(f'{D}/{k}.webp', quality=80, method=6); im.resize((320, 180), Image.LANCZOS).save(f'{D}/{k}-mini.webp', quality=78, method=6); t += os.path.getsize(f'{D}/{k}.webp') + os.path.getsize(f'{D}/{k}-mini.webp')
print(len(T), 'fotos,', round(t / 1024), 'KB')
N = os.path.join(os.path.dirname(D.rstrip('/')), '..', 'fotos'); os.makedirs(N, exist_ok=True); lamina = Image.new('RGB', (320 * 5, 180 * 4), (12, 8, 24)); t = 0
for i, (k, v) in enumerate(T.items()):
    im = Image.open(f'{S}/{k}-{v}.png').convert('RGB'); im.resize((1280, 720), Image.LANCZOS).save(f'{N}/{k}.webp', quality=74, method=6); lamina.paste(im.resize((320, 180), Image.LANCZOS), (i % 5 * 320, i // 5 * 180)); t += os.path.getsize(f'{N}/{k}.webp')
lamina.save(f'{N}/destinos.webp', quality=76, method=6); print('nave:', round(t / 1024), 'KB y lámina de', round(os.path.getsize(f'{N}/destinos.webp') / 1024), 'KB')
