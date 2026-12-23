#!/usr/bin/env bash
# Prepara el banco de pruebas: baja three@0.160.0 y OrbitControls a lib/ y lo enlaza para Node.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p lib/addons/controls node_modules/three
V=https://cdn.jsdelivr.net/npm/three@0.160.0
[ -s lib/three.module.js ] || curl -sSfo lib/three.module.js $V/build/three.module.js
[ -s lib/addons/controls/OrbitControls.js ] || curl -sSfo lib/addons/controls/OrbitControls.js $V/examples/jsm/controls/OrbitControls.js
ln -sf ../../lib/three.module.js node_modules/three/three.module.js
echo '{"name":"three","version":"0.160.0","type":"module","main":"three.module.js"}' > node_modules/three/package.json
# Posprocesado para el banco de pruebas y el visor (bloom)
for f in postprocessing/EffectComposer postprocessing/RenderPass postprocessing/UnrealBloomPass postprocessing/OutputPass postprocessing/ShaderPass postprocessing/MaskPass postprocessing/Pass shaders/CopyShader shaders/LuminosityHighPassShader shaders/OutputShader; do
  mkdir -p "lib/addons/$(dirname "$f")"
  [ -s "lib/addons/$f.js" ] || curl -sSfo "lib/addons/$f.js" "$V/examples/jsm/$f.js"
done
echo "listo: $(pwd)"
