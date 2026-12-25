#!/usr/bin/env python3
"""Los tres materiales de un libro (portada, lomo y cantos) en un solo programa: lo que cambia entre ellos es de dónde sale la imagen, y ahora lo
dice un uniform. Se usa así:  python3 libros.py <libreria-3d.js de entrada> <de salida>"""
import sys
s = open(sys.argv[1], encoding='utf8').read()
CAMBIOS = [
    ("function parchear(mat, modo, uTiempo, holo) {\n  mat.onBeforeCompile = sh => {\n",
     "// Los tres lados comparten programa (en Windows cada uno tarda medio segundo en compilarse): cuál es lo dice uCara.\nconst CARAS = { portada: 0, lomo: 1, cantos: 2 };\nfunction parchear(mat, modo, uTiempo, holo) {\n  const uCara = { value: CARAS[modo] };\n  mat.onBeforeCompile = sh => {\n    sh.uniforms.uCara = uCara;\n"),
    ("attribute vec4 aPortada;${holo ?", "attribute vec4 aPortada;\nuniform float uCara;${holo ?"),
    ("""  ${modo === 'portada' ? 'vMapUv = mix(aPortada.xy, aPortada.zw, uv);'
    : modo === 'lomo' ? 'vec4 rr = normal.z > 0.5 ? aLomo : aBanda; vMapUv = mix(rr.xy, rr.zw, uv);'
    : 'vMapUv = vec2(uv.x * length(instanceMatrix[0].xyz) / 0.05, uv.y);'}
""", """  if (uCara < 0.5) vMapUv = mix(aPortada.xy, aPortada.zw, uv);
  else if (uCara < 1.5) { vec4 rr = normal.z > 0.5 ? aLomo : aBanda; vMapUv = mix(rr.xy, rr.zw, uv); }
  else vMapUv = vec2(uv.x * length(instanceMatrix[0].xyz) / 0.05, uv.y);
"""),
    ("  mat.customProgramCacheKey = () => `lib3d21-${modo}-${holo ? 'holo' : 'solido'}`;", "  mat.customProgramCacheKey = () => `lib3d22-${holo ? 'holo' : 'solido'}`;"),
]
for a, b in CAMBIOS:
    assert s.count(a) == 1, 'no encaja: ' + a[:80]
    s = s.replace(a, b)
open(sys.argv[2], 'w', encoding='utf8').write(s)
