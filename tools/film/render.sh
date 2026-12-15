#!/usr/bin/env bash
# Renders the film at 1080p in 4 parallel chunks and joins them into public/film/.
# Needs: node, ffmpeg, and `npm i --no-save three@0.160.0 playwright && npx playwright install chromium`.
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 src/build.py
tmp=$(mktemp -d); P=(0 15.5 31 46.5 62.2)
for i in 0 1 2 3; do node tools/film/record.cjs dist "$tmp/c$i.mp4" --from "${P[$i]}" --to "${P[$((i+1))]}" & done
wait
printf "file '%s'\n" "$tmp"/c{0,1,2,3}.mp4 > "$tmp/list.txt"
mkdir -p public/film
ffmpeg -y -loglevel error -f concat -safe 0 -i "$tmp/list.txt" -c copy -movflags +faststart public/film/ai-models-2026.mp4
ffmpeg -y -loglevel error -ss 2.6 -i public/film/ai-models-2026.mp4 -frames:v 1 -q:v 3 public/film/poster.jpg
python3 src/build.py
echo "film written to public/film/"
