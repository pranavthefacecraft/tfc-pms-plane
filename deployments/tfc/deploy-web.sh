#!/usr/bin/env bash
set -Eeuo pipefail

revision=${1:?A release commit SHA is required}
expected_image=${2:?An image ID is required}
expected_manifest=${3:?A manifest ID is required}
service=${4:-web}
[[ "$revision" =~ ^[a-f0-9]{40}$ ]]
[[ "$expected_image" =~ ^sha256:[a-f0-9]{64}$ ]]
[[ "$expected_manifest" =~ ^sha256:[a-f0-9]{64}$ ]]
case "$service" in
  web) repository=tfcpms/plane-frontend ;;
  live) repository=tfcpms/plane-live ;;
  *) echo "Unsupported deployment service: $service" >&2; exit 1 ;;
esac

cd /opt/tfcpms
exec 9>.web-deploy.lock
flock -n 9 || { echo "Another service deployment is running" >&2; exit 1; }

release="$repository:$revision"
latest="$repository:latest"
rollback="$repository:rollback-$revision"
release_image=$(docker image inspect "$release" --format '{{.Id}}')
if [[ "$release_image" != "$expected_image" && "$release_image" != "$expected_manifest" ]]; then
  echo "Loaded release identity does not match the verified artifact" >&2
  exit 1
fi
container=$(docker compose ps -q "$service")
test -n "$container"
[[ "$(docker inspect "$container" --format '{{.Config.Image}}')" == "$latest" ]]
previous=$(docker inspect "$container" --format '{{.Image}}')
is_healthy() {
  if [[ "$service" == web ]]; then
    [[ "$(docker inspect "$1" --format '{{.State.Health.Status}}')" == healthy ]]
  else
    docker exec "$1" node --input-type=module -e '
      const base = (process.env.LIVE_BASE_PATH || "/live").replace(/\/$/, "");
      const response = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}${base}/health/`, {
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok || (await response.json()).status !== "OK") process.exit(1);
    '
  fi
}
if [[ "$previous" == "$release_image" ]]; then
  is_healthy "$container"
  echo "This $service image is already deployed; preserving the existing rollback tag"
  exit 0
fi
docker tag "$previous" "$rollback"

wait_healthy() {
  local container_id
  for _ in {1..30}; do
    container_id=$(docker compose ps -q "$service")
    if [[ -n "$container_id" ]] && is_healthy "$container_id"; then
      return 0
    fi
    sleep 5
  done
  echo "$service did not become healthy" >&2
  return 1
}

restore_previous() {
  local status=$?
  trap - ERR HUP INT TERM
  set +e
  echo "Deployment failed; restoring $rollback" >&2
  docker tag "$rollback" "$latest"
  docker compose up -d --no-deps --no-build --pull never "$service"
  if wait_healthy; then
    echo "Previous $service image restored" >&2
  else
    echo "ROLLBACK FAILED: manual intervention required" >&2
  fi
  exit "$((status == 0 ? 1 : status))"
}
trap restore_previous ERR HUP INT TERM

docker tag "$release" "$latest"
docker compose up -d --no-deps --no-build --pull never "$service"
wait_healthy
container=$(docker compose ps -q "$service")
running_image=$(docker inspect "$container" --format '{{.Image}}')
if [[ "$running_image" != "$expected_image" && "$running_image" != "$expected_manifest" ]]; then
  echo "Running $service identity does not match the verified artifact" >&2
  false
fi
curl --fail --silent --show-error --retry 5 --retry-delay 3 --max-time 15 \
  https://tfcpms.tfcmockup.com/ > /dev/null
curl --fail --silent --show-error --retry 5 --retry-delay 3 --max-time 15 \
  https://tfcpms.tfcmockup.com/api/instances/ > /dev/null
if [[ "$service" == live ]]; then
  curl --fail --silent --show-error --retry 5 --retry-delay 3 --max-time 15 \
    https://tfcpms.tfcmockup.com/live/health/ > /dev/null
fi
trap - ERR HUP INT TERM
echo "Deployed $service commit $revision; rollback image: $rollback"
