#!/bin/sh
# index.html (página propia, modo estándar) = cabecera + demo.src.html (la versión que se publica como Artifact)
cd "$(dirname "$0")"
{ printf '<!doctype html>\n<html lang="es">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'; cat demo.src.html; } > index.html
