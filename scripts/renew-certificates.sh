#!/usr/bin/env bash
set -euo pipefail

root_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
compose_files=(
  -f "$root_dir/podman-compose.yml"
  -f "$root_dir/podman-compose.prod.yml"
)

podman compose "${compose_files[@]}" stop nginx
restart_nginx() {
  podman compose "${compose_files[@]}" start nginx
}
trap restart_nginx EXIT

podman compose "${compose_files[@]}" --profile certbot run --rm --service-ports certbot renew --standalone --quiet

restart_nginx
trap - EXIT
