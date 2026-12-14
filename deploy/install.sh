#!/usr/bin/env bash
# Run as root from the extracted release at /opt/flip7/releases/<id>.
set -euo pipefail
cd "$(dirname "$0")/.."
app=/opt/flip7
release=$PWD
site=/etc/nginx/sites-available/choreo-combined
snippet=/etc/nginx/snippets/flip7.conf
unit=/etc/systemd/system/flip7.service
include="include $snippet;"
[[ "$release" == "$app"/releases/* && -f dist/index.html && -f node_modules/ws/wrapper.mjs ]]
[[ "$(readlink -f /etc/nginx/sites-enabled/choreo-combined)" == "$site" ]]
[[ $(grep -Ec '^\s*server_name\s+_;\s*$' "$site") == 1 ]]
nginx -t
for file in dist/art/*.glb.gz; do
    [[ -f "${file%.gz}" ]] || gzip -dk "$file"
done
chmod -R a+rX "$release"
prev=$(readlink "$app/current" || true)
if [[ -z "$prev" ]]; then
    [[ ! -e "$unit" && ! -e "$snippet" && ! -e "$app/current" ]]
    [[ -z "$(ss -H -ltn 'sport = :7187')" ]]
else
    [[ "$prev" == "$app"/releases/* && -f "$unit" && -f "$snippet" ]]
fi
backup="$app/backups/$(basename "$release")"
install -d -m 700 "$app/backups"
mkdir -m 700 "$backup"
cp -a "$site" "$backup/site"
if [[ -n "$prev" ]]; then
    cp -a "$unit" "$backup/service"
    cp -a "$snippet" "$backup/snippet"
fi
activate() {
    ln -s "$1" "$release/.next"
    mv -Tf "$release/.next" "$app/current"
}
# A client-only release must not restart the in-memory rooms.
if [[ -n "$prev" ]] && systemctl is-active --quiet flip7 &&
    cmp -s deploy/flip7.service "$unit" && cmp -s deploy/flip7.nginx.conf "$snippet" &&
    cmp -s server.mjs "$prev/server.mjs" && cmp -s scoring.mjs "$prev/scoring.mjs" &&
    cmp -s game.mjs "$prev/game.mjs" && diff -qr node_modules "$prev/node_modules" &&
    grep -Fq "$include" "$site"; then
    trap 'activate "$prev"' ERR
    activate "$release"
    curl -fsS http://127.0.0.1/flip7/ | cmp - dist/index.html
    echo 'Client updated, keeping live rooms'
    exit 0
fi
# Never replace the game process during an active session.
if [[ -n "$prev" && -n "$(ss -Htn state established 'sport = :7187')" ]]; then
    echo 'Live clients connected, service unchanged.' >&2
    exit 1
fi
rollback() {
    trap - ERR
    set +e
    echo "Restoring previous configuration" >&2
    cp -a "$backup/site" "$site"
    if [[ -n "$prev" ]]; then
        cp -a "$backup/snippet" "$snippet"
        cp -a "$backup/service" "$unit"
        activate "$prev"
        systemctl daemon-reload
        systemctl restart flip7
    else
        systemctl disable --now flip7
        for f in "$unit" "$snippet" "$app/current"; do
            if [[ -e "$f" ]]; then mv "$f" "$backup/"; fi
        done
        systemctl daemon-reload
    fi
    nginx -t && systemctl reload nginx
    exit 1
}
trap rollback ERR
activate "$release"
install -m 644 deploy/flip7.service "$unit"
install -m 644 deploy/flip7.nginx.conf "$snippet"
systemctl daemon-reload
systemctl restart flip7
sleep 1
curl --retry-connrefused --retry 5 --retry-delay 1 -fsS -o /dev/null http://127.0.0.1:7187/
if ! grep -Fq "$include" "$site"; then
    sed -i "/^\\s*server_name\\s\+_;\\s*$/a\\    $include" "$site"
fi
grep -Fq "$include" "$site"
nginx -t
systemctl reload nginx
sleep 1
curl -fsS http://127.0.0.1/flip7/ | grep -q '/flip7/assets/'
systemctl enable flip7
systemctl is-active flip7 nginx
