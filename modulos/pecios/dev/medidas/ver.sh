#!/bin/sh
# ver.sh salida columnas prefijo nombres…: hoja de contactos
o=$1; c=$2; p=$3; shift 3; l=""; for n in "$@"; do l="$l $p-$n"; done; python3 /tmp/hoja.py $o $c $l
