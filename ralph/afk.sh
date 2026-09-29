#!/bin/bash
set -eo pipefail

if [ -z "$1" ]; then
  echo "Usage: $0 <iterations> [issue]"
  exit 1
fi

npx tsx ./.sandcastle/main.mts "${2:-}" "$1"
