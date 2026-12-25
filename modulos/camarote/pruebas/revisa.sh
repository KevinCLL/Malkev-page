#!/bin/bash
# lo que las pruebas dicen y su código de salida no: MAL, errores, excepciones y avisos que no sean el del compilador en paralelo.   revisa.sh [desde: fichero de referencia]
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; cd $S/logs; n=0; mal=0
for f in $(ls {a,d,n,r}-*.log); do [ -n "$1" ] && [ ! "$f" -nt "$1" ] && continue; n=$((n + 1))
  r=$(grep -nE '\bMAL\b|\^ mal|NO LLEGA|excepción|errores \[[^]]|Error:|TimeoutError|http [45][0-9][0-9]|×[0-9]+ (error|warning)' $f | grep -vE 'KHR_parallel_shader_compile|que falla aposta' | head -4)
  [ -n "$r" ] && { mal=$((mal + 1)); echo "== $f"; echo "$r" | cut -c1-300; }; done; echo "$n registros mirados, $mal con algo"
