#!/usr/bin/env bash
# Keep a build folder in memory instead of on a nearly full disk (macOS).
#
#   scripts/ramdisk.sh up .next-e2e 600     # browser-test build, 600 MB
#   scripts/ramdisk.sh up .next 500         # the dev server's build cache
#   scripts/ramdisk.sh down .next-e2e       # eject it (the contents are gone; they are only a cache)
#
# The folder is mounted inside the project, which matters: the bundler resolves packages
# relative to where the build output lives, so a symlink to somewhere else does not work.
set -euo pipefail
cmd="${1:?usage: ramdisk.sh up|down <dir> [megabytes]}"; dir="${2:?folder name}"; mb="${3:-500}"
root="$(cd "$(dirname "$0")/.." && pwd)"; target="$root/$dir"
mounted() { mount | grep -q " on $target "; }

case "$cmd" in
  up)
    if mounted; then echo "$dir is already a RAM disk"; exit 0; fi
    dev="$(hdiutil attach -nomount "ram://$((mb * 2048))" | awk '{print $1}')"
    diskutil erasevolume HFS+ "ram-${dir#.}" "$dev" >/dev/null
    diskutil unmount "$dev" >/dev/null
    mkdir -p "$target"
    diskutil mount -mountPoint "$target" "$dev" >/dev/null
    echo "$dir is now a ${mb} MB RAM disk ($dev). It disappears on eject or restart, which is fine for a cache."
    ;;
  down)
    mounted || { echo "$dir is not a RAM disk"; exit 0; }
    diskutil eject "$(mount | awk -v t=" on $target " 'index($0, t) {print $1}')" >/dev/null
    echo "ejected $dir"
    ;;
  *) echo "usage: ramdisk.sh up|down <dir> [megabytes]"; exit 1;;
esac
