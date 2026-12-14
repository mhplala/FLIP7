#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-main}" in
  main) name=flip7; port=7187 ;;
  club) name=flip7club; port=7188 ;;
  *) echo 'Usage: bash deploy/pack.sh [main|club]' >&2; exit 2 ;;
esac
npm test
npm run build -- --base="/$name/" --outDir dist-public
stage=$(mktemp -d "${TMPDIR:-/tmp}/flip7-XXXXXXXX")
mkdir -p "$stage/app/node_modules/ws" "$stage/app/deploy"
cp server.mjs game.mjs scoring.mjs "$stage/app/"
cp -R node_modules/ws/{index.js,wrapper.mjs,package.json,lib,LICENSE} "$stage/app/node_modules/ws/"
for file in flip7.service flip7.nginx.conf install.sh; do
  sed -e "s/flip7/$name/g" -e "s/7187/$port/g" "deploy/$file" > "$stage/app/deploy/${file/flip7/$name}"
done
cp -R dist-public "$stage/app/dist"
find "$stage/app/dist" -type f \( -name '*.js' -o -name '*.css' -o -name '*.glb' \) -exec gzip -9 -k {} +
# Ship only one copy of each large model. The installer restores uncompressed files.
export COPYFILE_DISABLE=1
tar --no-xattrs -C "$stage/app" --exclude='.DS_Store' --exclude='*.glb' -czf "$stage/flip7.tar.gz" .
shasum -a 256 "$stage/flip7.tar.gz"
