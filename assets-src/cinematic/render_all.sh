#!/bin/bash
cd "$(dirname "$0")/.."  # expects ph/, pylib/ and src/ (these scripts) side by side
for j in "S1 0:48 1600 670" "S4 0:72 1600 670" "S7 0:48 1280 536" "S3 0:36 1280 536" "S5 0:48 1280 536" "S2 0:60 1280 536" "S6 0:48 1280 536"; do set -- $j
 for k in 1 2 3; do PYTHONPATH=pylib python3 src/run.py $1 $2 $3 $4 8 out/final >> out/full_$1.log 2>&1 && break; done; done; echo DONE
