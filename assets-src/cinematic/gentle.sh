#!/bin/bash
# The film on a laptop without cooking it: half the cores, at the lowest priority, 20 minutes of
# work and 5 of rest. Ctrl+C stops it; started again, it goes on after the last finished frame.
CORES=$(sysctl -n hw.ncpu 2>/dev/null || nproc)
export THREADS=${THREADS:-$((CORES / 2))} WORK_MIN=${WORK_MIN:-20} REST_MIN=${REST_MIN:-5}
echo "$THREADS of $CORES cores, $WORK_MIN min work, $REST_MIN min rest"
exec nice -n 19 bash "$(dirname "$0")/render_all.sh"
