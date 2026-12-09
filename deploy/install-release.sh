#!/usr/bin/env bash
set -Eeuo pipefail

if [[ $EUID != 0 || $# != 2 || ! $2 =~ ^[0-9]{8}T[0-9]{6}Z$ ]]; then
    echo "Usage: sudo bash install-release.sh archive.tar.gz release-id" >&2
    exit 2
fi

archive=$1
release_id=$2
app_dir=/opt/cozyweb-games
release_dir="$app_dir/releases/$release_id"
unit=/etc/systemd/system/cozyweb-games.service
caddy=/opt/homelab/data/caddy/Caddyfile
caddy_container=caddy-caddy-1
caddy_candidate_path="/tmp/cozyweb-games-$release_id.caddy"
caddy_backup="/opt/homelab/backups/Caddyfile-cozyweb-games-$release_id"
scratch=$(mktemp -d)
previous_release=
unit_installed=false
site_written=false
switched=false

finish() {
    code=$?
    trap - EXIT
    if (( code != 0 )); then
        set +e
        if $site_written; then
            cat "$caddy_backup" > "$caddy"
            docker exec "$caddy_container" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
        fi
        if $unit_installed && [[ -f "$scratch/old-unit" ]]; then
            install -m 0644 "$scratch/old-unit" "$unit"
            systemctl daemon-reload
        fi
        if $switched; then
            if [[ -n $previous_release ]]; then
                ln -sfn "$previous_release" "$app_dir/current"
                systemctl restart cozyweb-games.service
            else
                systemctl disable --now cozyweb-games.service
                rm -f "$app_dir/current"
            fi
        fi
        if $unit_installed && [[ ! -f "$scratch/old-unit" ]]; then
            rm -f "$unit"
            systemctl daemon-reload
        fi
    fi
    docker exec "$caddy_container" rm -f "$caddy_candidate_path" >/dev/null 2>&1 || true
    rm -rf "$scratch"
    exit "$code"
}
trap finish EXIT

exec 9>/run/lock/cozyweb-games-release.lock
flock 9
if [[ -e "$release_dir" ]]; then
    echo "Release already exists: $release_id" >&2
    exit 1
fi
if [[ -L "$app_dir/current" ]]; then
    previous_release=$(readlink -f "$app_dir/current")
fi
if [[ -f "$unit" ]]; then
    cp "$unit" "$scratch/old-unit"
fi

install -d -m 0755 "$release_dir"
tar -xzf "$archive" -C "$release_dir" --no-same-owner --no-same-permissions
python3 -m venv "$release_dir/.venv"
"$release_dir/.venv/bin/pip" install --disable-pip-version-check --only-binary=:all: \
    --index-url https://mirrors.tencentyun.com/pypi/simple --retries 2 --timeout 20 \
    -r "$release_dir/requirements.txt"

# Keep the live bind-mounted file inode. Validate a candidate before changing it.
if ! grep -Eq '^games\.cozyweb\.cloud[[:space:]]*\{' "$caddy"; then
    cp -p "$caddy" "$caddy_backup"
    cp -p "$caddy" "$scratch/caddy-next"
    printf '\n' >> "$scratch/caddy-next"
    cat "$release_dir/deploy/cozyweb-games.caddy" >> "$scratch/caddy-next"
    docker exec -i "$caddy_container" sh -c 'cat > "$1"' sh "$caddy_candidate_path" < "$scratch/caddy-next"
    docker exec "$caddy_container" caddy validate --config "$caddy_candidate_path" --adapter caddyfile
fi

install -m 0644 "$release_dir/deploy/cozyweb-games.service" "$unit"
unit_installed=true
ln -s "$release_dir" "$app_dir/current-$release_id"
mv -Tf "$app_dir/current-$release_id" "$app_dir/current"
switched=true
systemctl daemon-reload
systemctl reset-failed cozyweb-games.service 2>/dev/null || true
systemctl enable --now cozyweb-games.service
if [[ -n $previous_release ]]; then
    systemctl restart cozyweb-games.service
fi

ready=false
for _ in {1..15}; do
    if curl -fsS --max-time 2 http://172.20.0.1:8074/api/health; then
        ready=true
        break
    fi
    sleep 1
done
if ! $ready; then
    journalctl -u cozyweb-games.service -n 35 --no-pager
    exit 1
fi
docker exec "$caddy_container" wget -qO- http://172.20.0.1:8074/api/health

if [[ -f "$scratch/caddy-next" ]]; then
    if ! cmp -s "$caddy" "$caddy_backup"; then
        echo "Caddyfile changed while staging; rerun with the updated configuration." >&2
        exit 1
    fi
    site_written=true
    cat "$scratch/caddy-next" > "$caddy"
    docker exec "$caddy_container" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
fi
