#!/usr/bin/env bash
# Renders the film at 1080p in 4 parallel chunks and joins them into media/ (kept out of the deployed site).
# Needs: node, ffmpeg, and `npm i --no-save three@0.160.0 playwright && npx playwright install chromium`.
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 src/build.py
tmp=$(mktemp -d); P=(0 15.5 31 46.5 62.2)
for i in 0 1 2 3; do node tools/film/record.cjs dist "$tmp/c$i.mp4" --from "${P[$i]}" --to "${P[$((i+1))]}" & done
wait
printf "file '%s'\n" "$tmp"/c{0,1,2,3}.mp4 > "$tmp/list.txt"
mkdir -p media
ffmpeg -y -loglevel error -f concat -safe 0 -i "$tmp/list.txt" -c copy "$tmp/master.mp4"
ffmpeg -y -loglevel error -i "$tmp/master.mp4" -c:v libx264 -preset slow -crf 24 -maxrate 3.2M -bufsize 6.4M -pix_fmt yuv420p -movflags +faststart media/ai-models-2026-film.mp4
ffmpeg -y -loglevel error -ss 2.6 -i media/ai-models-2026-film.mp4 -frames:v 1 -q:v 3 media/ai-models-2026-film-poster.jpg
echo "film written to media/"
