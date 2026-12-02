#!/usr/bin/env bash
# Full render of the Dancing Plague short at 2K (1440x2560) on a machine without a GPU.
# Software WebGL breaks when several tabs of ONE browser draw at once (they share one GPU process and sometimes
# sample each other's textures: tiled house fronts instead of the scene). So: --concurrency=1 per process, and
# PARTS separate processes (each its own browser) on separate frame ranges, then join + mux the sound.
# usage (from the repo root): bash shorts/dancing-plague/tools/render.sh [PARTS]
set -euo pipefail
PARTS=${1:-3}
COMP=DancingPlague
OUT=out/dancing/final
export TMPDIR=$PWD/remotion-tmp TEMP=$PWD/remotion-tmp TMP=$PWD/remotion-tmp
mkdir -p "$OUT/parts" remotion-tmp
BROWSER=${BROWSER_EXECUTABLE:-/opt/pw-browsers/chromium}
npx remotion bundle src/index.ts --out-dir remotion-tmp/bundle-dancing --log=warn
TOTAL=$(node -e "const s=require('fs').readFileSync('src/videos/dancing/cues.ts','utf8');console.log(Math.round((+s.match(/end: ([\d.]+)/)[1]+0.6)*30))")
echo "frames: $TOTAL in $PARTS parts"
for ((p=0; p<PARTS; p++)); do
  a=$(( p * TOTAL / PARTS )); b=$(( (p + 1) * TOTAL / PARTS - 1 ))
  ( npx remotion render remotion-tmp/bundle-dancing $COMP "$OUT/parts/p$p.mp4" --codec h264 --crf 16 --scale 1.3333333333333333 \
      --frames=$a-$b --concurrency=1 --timeout=300000 --browser-executable="$BROWSER" --log=warn > "$OUT/parts/p$p.log" 2>&1 \
    && echo "part $p ($a-$b) done" ) &
done
wait
for ((p=0; p<PARTS; p++)); do echo "file 'parts/p$p.mp4'"; done > "$OUT/list.txt"
ffmpeg -loglevel error -y -f concat -safe 0 -i "$OUT/list.txt" -c copy "$OUT/video.mp4"
# Remotion writes a silent audio track: take the picture from the video and the sound from the mix
ffmpeg -loglevel error -y -i "$OUT/video.mp4" -i shorts/dancing-plague/audio/out/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k \
  -movflags +faststart "$OUT/dancing_plague_2k.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames:format=duration -of compact "$OUT/dancing_plague_2k.mp4"
