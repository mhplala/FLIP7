#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(uname -s)" == Darwin ]]; then
  probe="$(mktemp -d)"
  trap 'rm -f "$probe/check" && rmdir "$probe"' EXIT
  clang -fmodules-cache-path="${TMPDIR:-/tmp}/flip7-modules" -framework Foundation -framework Metal art/check-metal.m -o "$probe/check"
  "$probe/check" || { echo '当前进程无法访问 Metal，跳过 Blender 启动。请在能使用 GPU 的终端导出。' >&2; exit 1; }
  BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
fi
"${BLENDER:-blender}" --background --factory-startup -t 4 --python-exit-code 1 -P art/tavern.py
"${BLENDER:-blender}" --background --factory-startup -t 4 --python-exit-code 1 -P art/players.py
