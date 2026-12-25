#!/bin/bash
# Temporal: la carga de la nave en Safari, tal cual y con dos cambios, sin nada compilado de antes. Uso: ronda.sh <navegador> <variante>…
nav=$1; shift
cd "$(dirname "$0")/.." || exit 1
cache=$(getconf DARWIN_USER_CACHE_DIR 2>/dev/null)
sysctl -n machdep.cpu.brand_string hw.ncpu hw.memsize 2>/dev/null
puerto=4800
for v in "$@"; do
  puerto=$((puerto + 1)); m=$(mktemp -d); cp -R ../web/modulos/. "$m/"
  case $v in
    paralelo) cp temporal/listos.js "$m/nave-unificada/unificada/" ;;
    tandas) cp temporal/estreno.js "$m/nave-unificada/unificada/" ;;
    las-dos) cp temporal/listos.js temporal/estreno.js "$m/nave-unificada/unificada/" ;;
  esac
  echo; echo "################ $v"
  if [ -n "$cache" ]; then find "$cache" -type d -name '*com.apple.metal*' -prune -exec du -sh {} \; -exec rm -rf {} + 2>/dev/null; fi
  (cd ../web && MODULOS_DIR="$m" HOST=127.0.0.1 PORT=$puerto NODE_ENV=production DATABASE_URL='' CATALOGO_API_URL='' exec node dist/server/entry.mjs) > /dev/null 2>&1 &
  s=$!; for _ in $(seq 40); do curl -sf -o /dev/null "http://127.0.0.1:$puerto/api/salud" && break; sleep 0.25; done
  node temporal/sonda.mjs "http://127.0.0.1:$puerto" "$nav" 2 || true
  mkdir -p informe; for f in sonda-*.jpg; do [ -f "$f" ] && mv "$f" "informe/$v-$f"; done
  kill $s
done
