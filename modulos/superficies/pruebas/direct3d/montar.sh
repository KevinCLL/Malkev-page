#!/bin/bash
# montar.sh : prepara en $D3D (por defecto /tmp/direct3d) el compilador de sombreadores de Direct3D, el mismo que usa Chrome en Windows, para usarlo desde Linux con Wine.
# Necesita apt y pip. La biblioteca d3dcompiler_47.dll es de Microsoft: se saca de un paquete de PyPI y no se guarda en el repositorio.
set -e; AQUI=$(cd "$(dirname "$0")" && pwd); D=${D3D:-/tmp/direct3d}; mkdir -p "$D/bin" "$D/rueda"
apt-get install -y -qq wine64 gcc-mingw-w64-x86-64 glslang-tools spirv-cross > "$D/apt.log" 2>&1
pip download -q --no-deps --only-binary=:all: --platform win_amd64 -d "$D/rueda" PyQt5-Qt5
python3 -I - "$D" <<'PY'
import sys, glob, zipfile
d = sys.argv[1]; z = zipfile.ZipFile(glob.glob(d + '/rueda/*.whl')[0]); n = [x for x in z.namelist() if x.lower().endswith('d3dcompiler_47.dll')][0]; open(d + '/bin/d3dcompiler_47.dll', 'wb').write(z.read(n))
PY
x86_64-w64-mingw32-gcc -O2 -o "$D/bin/fxc.exe" "$AQUI/fxc.c"
"$AQUI/fxc.sh" ps_5_0 2>/dev/null || true; echo "listo en $D"
