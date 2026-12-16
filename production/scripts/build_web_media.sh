#!/usr/bin/env bash
# Converts Blender PNG renders (kept as masters) into web delivery tiers.
# Usage: bash production/scripts/build_web_media.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SRC="$ROOT/production/blender/renders/seq_desktop"
OUT="$ROOT/al-manar-web/public/media"
mkdir -p "$OUT/hero/desktop" "$OUT/hero/mobile" "$OUT/catalog"

# Desktop tier: 1600x900, mobile tier: 960x540 (also used for stills fallback)
ffmpeg -v error -y -start_number 1 -i "$SRC/am_hero_%04d.png" -vf "scale=1600:-2:flags=lanczos" \
  -c:v libwebp -quality 74 -compression_level 5 -start_number 1 -f image2 "$OUT/hero/desktop/f_%04d.webp"
ffmpeg -v error -y -start_number 1 -i "$SRC/am_hero_%04d.png" -vf "scale=960:-2:flags=lanczos" \
  -c:v libwebp -quality 68 -compression_level 5 -start_number 1 -f image2 "$OUT/hero/mobile/f_%04d.webp"

# Hero still (LCP image)
ffmpeg -v error -y -i "$ROOT/production/blender/renders/hero_still_2560.png" -c:v libwebp -quality 80 "$OUT/hero/hero-still-2560.webp"

# Neutral catalog fixture visuals (square crops, dev-only)
i=1
for f in 0045 0066 0104; do
  ffmpeg -v error -y -i "$SRC/am_hero_$f.png" -vf "crop=900:900:(in_w-900)/2:0" -c:v libwebp -quality 80 "$OUT/catalog/fixture-pail-$i.webp"
  i=$((i+1))
done

echo "desktop: $(ls "$OUT/hero/desktop" | wc -l) frames, $(du -sh "$OUT/hero/desktop" | cut -f1)"
echo "mobile:  $(ls "$OUT/hero/mobile" | wc -l) frames, $(du -sh "$OUT/hero/mobile" | cut -f1)"
