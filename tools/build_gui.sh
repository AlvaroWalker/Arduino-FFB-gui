#!/usr/bin/env bash
# Linux/macOS wrapper:  ./tools/build_gui.sh all [--export]
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/build_gui.py "$@"
