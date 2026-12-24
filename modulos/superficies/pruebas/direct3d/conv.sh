#!/bin/bash
# conv.sh carpeta : GLSL final → SPIR-V → HLSL de cada .vert y .frag. Alguno no se deja convertir (gl_PointCoord, un return a mitad del vértice): es cosa del conversor, en Windows compilan.
cd "$1"; for f in *.frag *.vert; do e=${f##*.}; sed -e '1s/^#version 300 es/#version 450/' -e 's/^#extension .*//' "$f" > "_t.$e"; grep -q '^#version' "_t.$e" || sed -i '1i #version 450' "_t.$e"
glslangValidator -G --aml --amb -S $e -o "$f.spv" "_t.$e" > "$f.log" 2>&1 || { echo "glslang $f"; tail -4 "$f.log"; continue; }; spirv-cross "$f.spv" --hlsl --shader-model 50 --output "$f.hlsl" > "$f.log" 2>&1 && sed -i -E "s/ : register\([a-z0-9]+\)//" "$f.hlsl" || { echo "cross $f"; tail -3 "$f.log"; }; done; ls *.hlsl 2>/dev/null | wc -l
