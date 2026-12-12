#!/usr/bin/env bash
set -Eeuo pipefail

image=${1:?pass the locally built image name}
work=$(mktemp -d)
expected_br=${2-br}
# Use an isolated Docker network so this also works with rootless Docker.
web="wallpaper-web-smoke-${work##*/}"
network="$web"
api="$web-api"

cleanup() {
  if [[ $1 != 0 ]]; then
    docker logs --tail 40 "$web" >&2 || true
  fi
  docker rm -f "$web" "$api" >/dev/null 2>&1 || true
  docker network rm "$network" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap 'cleanup "$?"' EXIT
trap 'printf "Smoke check failed on line %s: %s\n" "$LINENO" "$BASH_COMMAND" >&2' ERR

docker network create "$network" >/dev/null
# Use the image's own Nginx as a local test upstream on two ports.
docker run -d --rm --name "$api" --network "$network" --entrypoint sh "$image" -c '
  cat > /tmp/smoke-api.conf <<EOF
events {}
http {
    server { listen 8101; return 200 "upstream-a"; }
    server { listen 8102; return 200 "upstream-b"; }
}
EOF
  exec nginx -c /tmp/smoke-api.conf -g "daemon off;"
' >/dev/null

for spec in 8101:upstream-a 8102:upstream-b; do
  port=${spec%%:*}
  expected=${spec#*:}
  docker run -d --rm --name "$web" --network "$network" \
    -e "API_UPSTREAM=http://$api:$port" \
    -p "127.0.0.1::8080" "$image" >/dev/null

  web_port=$(docker port "$web" 8080/tcp)
  base="http://$web_port"
  ready=false
  for _ in {1..30}; do
    if curl -fsS "$base/healthz" > /dev/null 2>&1; then
      ready=true
      break
    fi
    sleep 1
  done
  [[ $ready == true ]] || { docker logs "$web"; exit 1; }

  curl -fsS "$base/" -o "$work/index.html"
  curl -fsS "$base/deep/route" -o "$work/deep.html"
  cmp "$work/index.html" "$work/deep.html"
  asset=$(grep -oE '/assets/[^" ]+\.js' "$work/index.html" | head -1)
  [[ -n $asset ]] || { echo 'No compiled JavaScript asset in index.html' >&2; exit 1; }
  curl -fsS "$base$asset" -o "$work/plain.body"

  curl -fsS "$base/fonts/wenkai-000.woff2" -o /dev/null
  curl -fsS "$base/fonts/wenkai.css" -o "$work/font.css"
  curl -fsS --compressed -D "$work/font.headers" -H 'Accept-Encoding: br' \
    "$base/fonts/wenkai.css" -o "$work/font.decoded.css"
  tr -d '\r' < "$work/font.headers" | grep -iqx 'Content-Type: text/css'
  cmp "$work/font.css" "$work/font.decoded.css"

  check_encoding() {
    local accept=$1 expected_encoding=$2
    curl -fsS --compressed -D "$work/headers" -H "Accept-Encoding: $accept" \
      "$base$asset" -o "$work/decoded.body"
    tr -d '\r' < "$work/headers" > "$work/headers.lf"
    grep -Eiq '^Content-Type: (application|text)/javascript$' "$work/headers.lf"
    grep -iqx 'Vary: Accept-Encoding' "$work/headers.lf"
    grep -iqx 'Cache-Control: public, max-age=31536000, immutable' "$work/headers.lf"
    local actual_encoding
    actual_encoding=$(awk 'tolower($1) == "content-encoding:" { print $2 }' "$work/headers.lf")
    if [[ $actual_encoding != "$expected_encoding" ]]; then
      echo "Accept-Encoding: $accept gave '${actual_encoding}', expected '${expected_encoding}'" >&2
      return 1
    fi
    cmp "$work/plain.body" "$work/decoded.body"
  }

  if [[ -z $expected_br ]]; then
    [[ -z $(docker exec "$web" find /usr/share/nginx/html -name '*.br') ]]
  fi
  check_encoding br "$expected_br"
  check_encoding 'br, gzip' "${expected_br:-gzip}"
  check_encoding 'gzip, br;q=1.0' "${expected_br:-gzip}"
  check_encoding 'br;q=0.1' "$expected_br"
  check_encoding 'br;q=0, gzip' gzip
  check_encoding 'gzip, br;q=0.000' gzip
  check_encoding 'br;q=0, gzip;q=0' ''
  check_encoding identity ''

  status=$(curl -sS -D "$work/missing.headers" -H 'Accept-Encoding: br' \
    -o /dev/null -w '%{http_code}' "$base/assets/missing.js")
  [[ $status == 404 ]]
  if grep -iq '^Content-Encoding:' "$work/missing.headers"; then
    echo 'Missing asset response incorrectly has Content-Encoding' >&2
    exit 1
  fi

  # Simulate one missing sidecar in the disposable container.
  if [[ $expected_br == br ]]; then
    docker exec "$web" mv "/usr/share/nginx/html$asset.br" "/usr/share/nginx/html$asset.br.smoke"
    check_encoding br ''
    check_encoding 'br, gzip' gzip
  fi

  actual=$(curl -fsS "$base/api/v1/wallpapers?date=2026-10-01")
  [[ $actual == "$expected" ]] || { echo "Expected $expected, received $actual" >&2; exit 1; }
  docker rm -f "$web" > /dev/null
done

echo 'Frontend image, SPA fallback, Brotli/gzip negotiation, assets and API switching passed.'
