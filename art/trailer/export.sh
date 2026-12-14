#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# Run npm run dev first. The release server intentionally excludes the film tools.
export FILM_TMP="${FILM_TMP:-$(mktemp -d)}"
export REPLAY="${REPLAY:-$FILM_TMP/replay}"
mkdir -p "$REPLAY" "$FILM_TMP"
if [[ ! -f "$REPLAY/shot0.jpg" ]]; then
  ffmpeg -v error -i previews/showdown.mp4 -vf fps=60 -q:v 2 -start_number 0 -y "$REPLAY/shot%d.jpg"
fi
node art/trailer/render.mjs video
node art/trailer/render.mjs sound
ffmpeg -v error -i "$FILM_TMP/picture.mp4" -f s16le -ar 48000 -ac 2 -i "$FILM_TMP/score.pcm" \
  -map 0:v:0 -map 1:a:0 -c:v libx264 -crf 19 -preset medium -profile:v high \
  -vf 'scale=out_color_matrix=bt709,format=yuv420p' -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -af 'volume=3dB,alimiter=limit=0.83:level=false:attack=4:release=65:latency=1' -c:a aac -ar 48000 -b:a 224k \
  -metadata title='七翻酒馆 · 第七张' -metadata comment='游戏实机与原创 3D 宣传短片' \
  -movflags +faststart -shortest -y previews/flip7-trailer.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames previews/flip7-trailer.mp4
