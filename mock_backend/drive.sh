#!/usr/bin/env bash
# drive.sh — step mir-001 and amr-001 through the factory floor path
# and watch them move on the 3-D map.
#
# coordinateSystem "navigation": nav(x, y, z) -> world(x, -z, y)
# Factory floor: world X≈-17..9, Y≈15..49, Z≈0
# nav.y = world.z (floor height ≈ 0)
# nav.z = -world.y  →  use negative z values (-18 to -45) to reach the floor
#
# Usage:
#   bash drive.sh              # default: both robots loop the full path
#   bash drive.sh --once       # run the path once then stop
#   bash drive.sh --reverse    # amr-001 drives the path in reverse
#   bash drive.sh --inner      # both robots loop just the inner section
#   bash drive.sh --steps      # step mir-001 through waypoints with 3 s pauses
#   bash drive.sh --reset      # reset both robots and exit

set -euo pipefail

API="http://localhost:8008"
NGSI="http://localhost:9999/ngsi-ld"

# Helpers
put()  { curl -s -X PUT  "$1" -H "Content-Type: application/json" -d "$2" > /dev/null; }
patch(){ curl -s -X PATCH "$1" -H "Content-Type: application/json" -d "$2" > /dev/null; }

# ---------------------------------------------------------------------------
# Named waypoints  (nav coords → world result)
# ---------------------------------------------------------------------------
WP_START='{"x":-8, "y":0,"z":-18}'   # → world(-8,  18, 0)
WP_1='    {"x": 5, "y":0,"z":-18}'   # → world( 5,  18, 0)
WP_2='    {"x": 5, "y":0,"z":-32}'   # → world( 5,  32, 0)
WP_3='    {"x": 5, "y":0,"z":-45}'   # → world( 5,  45, 0)
WP_4='    {"x":-8, "y":0,"z":-45}'   # → world(-8,  45, 0)
WP_5='    {"x":-8, "y":0,"z":-32}'   # → world(-8,  32, 0)

# MIR-001 full rectangular loop
MIR_PATH='[
  {"id":0,"label":"Start","x":-8,"y":0,"z":-18},
  {"id":1,"label":"WP 1", "x": 5,"y":0,"z":-18},
  {"id":2,"label":"WP 2", "x": 5,"y":0,"z":-32},
  {"id":3,"label":"WP 3", "x": 5,"y":0,"z":-45},
  {"id":4,"label":"WP 4", "x":-8,"y":0,"z":-45},
  {"id":5,"label":"WP 5", "x":-8,"y":0,"z":-32}
]'

# MIR-001 reverse (clockwise → counter-clockwise)
MIR_REVERSE='[
  {"id":0,"label":"WP 5", "x":-8,"y":0,"z":-32},
  {"id":1,"label":"WP 4", "x":-8,"y":0,"z":-45},
  {"id":2,"label":"WP 3", "x": 5,"y":0,"z":-45},
  {"id":3,"label":"WP 2", "x": 5,"y":0,"z":-32},
  {"id":4,"label":"WP 1", "x": 5,"y":0,"z":-18},
  {"id":5,"label":"Start","x":-8,"y":0,"z":-18}
]'

# AMR-001 inner rectangle
AMR_PATH='[
  {"id":0,"label":"Start","x":-3,"y":0,"z":-22},
  {"id":1,"label":"WP 1", "x": 2,"y":0,"z":-22},
  {"id":2,"label":"WP 2", "x": 2,"y":0,"z":-40},
  {"id":3,"label":"Goal", "x":-3,"y":0,"z":-40}
]'

# Inner sub-loop: just the top half of MIR's path (WP2→WP3→WP4→WP5)
INNER_PATH='[
  {"id":0,"label":"WP 2","x": 5,"y":0,"z":-32},
  {"id":1,"label":"WP 3","x": 5,"y":0,"z":-45},
  {"id":2,"label":"WP 4","x":-8,"y":0,"z":-45},
  {"id":3,"label":"WP 5","x":-8,"y":0,"z":-32}
]'

# ---------------------------------------------------------------------------
# Modes
# ---------------------------------------------------------------------------

do_reset() {
  echo "Resetting both robots to default state..."
  put "$API/api/robots/mir-001" '{
    "id":"mir-001","name":"MIR 001","color":"#00A3FF",
    "enabled":true,"loop":true,"speed":2.0,
    "coordinateSystem":"navigation","startWaypointIndex":0,
    "path":'"$MIR_PATH"'
  }'
  put "$API/api/robots/amr-001" '{
    "id":"amr-001","name":"AMR 001","color":"#FF6B00",
    "enabled":true,"loop":true,"speed":1.5,
    "coordinateSystem":"navigation","startWaypointIndex":0,
    "path":'"$AMR_PATH"'
  }'
  patch "$NGSI/v1/entities/urn:ngsi-ld:StateMessage:mir-001/attrs" \
    '{"status":{"type":"Property","value":"Ready"},"pose":{"type":"Property","value":{"point2D":{"x":-8,"y":-18}}}}'
  patch "$NGSI/v1/entities/urn:ngsi-ld:StateMessage2:amr-001/attrs" \
    '{"status":{"type":"Property","value":"Idle"},"pose":{"type":"Property","value":{"point2D":{"x":-3,"y":-22}}}}'
  echo "Done."
}

do_full_loop() {
  local loop="$1"   # true or false
  echo "mir-001: full rectangular path (loop=$loop)"
  put "$API/api/robots/mir-001" '{
    "id":"mir-001","name":"MIR 001","color":"#00A3FF",
    "enabled":true,"loop":'"$loop"',"speed":2.0,
    "coordinateSystem":"navigation","startWaypointIndex":0,
    "path":'"$MIR_PATH"'
  }'
  patch "$NGSI/v1/entities/urn:ngsi-ld:StateMessage:mir-001/attrs" \
    '{"status":{"type":"Property","value":"Executing"},"pose":{"type":"Property","value":{"point2D":{"x":-8,"y":-18}}}}'

  echo "amr-001: inner rectangle (loop=$loop)"
  put "$API/api/robots/amr-001" '{
    "id":"amr-001","name":"AMR 001","color":"#FF6B00",
    "enabled":true,"loop":'"$loop"',"speed":1.5,
    "coordinateSystem":"navigation","startWaypointIndex":0,
    "path":'"$AMR_PATH"'
  }'
  patch "$NGSI/v1/entities/urn:ngsi-ld:StateMessage2:amr-001/attrs" \
    '{"status":{"type":"Property","value":"Moving"},"pose":{"type":"Property","value":{"point2D":{"x":-3,"y":-22}}}}'
}

do_reverse() {
  echo "mir-001: reverse (counter-clockwise)"
  put "$API/api/robots/mir-001" '{
    "id":"mir-001","name":"MIR 001","color":"#00A3FF",
    "enabled":true,"loop":true,"speed":2.0,
    "coordinateSystem":"navigation","startWaypointIndex":0,
    "path":'"$MIR_REVERSE"'
  }'
  echo "amr-001: forward (clockwise inner)"
  put "$API/api/robots/amr-001" '{
    "id":"amr-001","name":"AMR 001","color":"#FF6B00",
    "enabled":true,"loop":true,"speed":1.5,
    "coordinateSystem":"navigation","startWaypointIndex":0,
    "path":'"$AMR_PATH"'
  }'
  echo "Robots looping in opposite directions. Ctrl+C to stop."
  wait
}

do_inner() {
  echo "Both robots looping the top half of the factory floor"
  put "$API/api/robots/mir-001" '{
    "id":"mir-001","name":"MIR 001","color":"#00A3FF",
    "enabled":true,"loop":true,"speed":1.5,
    "coordinateSystem":"navigation","startWaypointIndex":0,
    "position":{"x":5,"y":0,"z":-32},
    "path":'"$INNER_PATH"'
  }'
  put "$API/api/robots/amr-001" '{
    "id":"amr-001","name":"AMR 001","color":"#FF6B00",
    "enabled":true,"loop":true,"speed":1.0,
    "coordinateSystem":"navigation","startWaypointIndex":2,
    "position":{"x":-8,"y":0,"z":-45},
    "path":'"$INNER_PATH"'
  }'
  echo "Both looping the inner section. Ctrl+C to stop."
  wait
}

do_step_walk() {
  local robot="mir-001"
  local waypoints=(
    "Start|$WP_START"
    "WP 1|$WP_1"
    "WP 2|$WP_2"
    "WP 3|$WP_3"
    "WP 4|$WP_4"
    "WP 5|$WP_5"
  )

  echo "Step-walking $robot through each waypoint (3 s per step)..."
  for entry in "${waypoints[@]}"; do
    local label="${entry%%|*}"
    local pos="${entry##*|}"
    echo "  → $label  $pos"
    put "$API/api/robots/$robot" '{
      "enabled":true,"loop":false,"speed":1.0,
      "coordinateSystem":"navigation",
      "position":'"$pos"',
      "path":[]
    }'
    sleep 3
  done
  echo "Step walk complete."
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

MODE="${1:-}"

case "$MODE" in
  --reset)   do_reset ;;
  --once)    do_full_loop false ;;
  --reverse) do_reverse ;;
  --inner)   do_inner ;;
  --steps)   do_step_walk ;;
  "")        do_full_loop true
             echo "Both robots now looping. Ctrl+C to stop, then run:"
             echo "  bash drive.sh --reset"
             wait ;;
  *)
    echo "Usage: bash drive.sh [--once | --reverse | --inner | --steps | --reset]"
    echo ""
    echo "  (no args)   Both robots loop the full path forever"
    echo "  --once      Run the full path once then stop"
    echo "  --reverse   mir-001 loops counter-clockwise, amr-001 clockwise"
    echo "  --inner     Both loop just the top half of the factory floor"
    echo "  --steps     Step mir-001 through each waypoint with a 3 s pause"
    echo "  --reset     Reset both robots to default looping state and exit"
    exit 1 ;;
esac
