#!/bin/bash
# fxc.sh ps_5_0|vs_5_0 fichero.hlsl… : ms, instrucciones y bytes de cada uno. Con el entorno limpio, porque Wine aborta con el de algunas máquinas.
D=${D3D:-/tmp/direct3d}; W=$(command -v wine64 || echo /usr/lib/wine/wine64)
exec env -i HOME="$HOME" PATH=/usr/bin:/bin WINEPREFIX="$D/pref" WINEDEBUG=-all timeout "${LIMITE:-280}" "$W" "$D/bin/fxc.exe" "$@"
