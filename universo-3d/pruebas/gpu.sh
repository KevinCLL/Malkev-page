#!/bin/bash
# Runs a command while holding one of 2 slots, so that no more than two software-rendered browsers run at once.
D=$(dirname "$(readlink -f "$0")")
while true; do
  for i in 1 2; do
    exec 9>"$D/.gpu$i.lock"
    if flock -n 9; then "$@"; r=$?; flock -u 9; exit $r; fi
  done
  sleep 0.5
done
