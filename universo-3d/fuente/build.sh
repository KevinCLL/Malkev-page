#!/bin/bash
cd "$(dirname "$(readlink -f "$0")")"; cat part1.js part2a.js part2b.js part3.js part4.js > ../universo.js && node --check --input-type=module < ../universo.js
