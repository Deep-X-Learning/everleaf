#!/usr/bin/env bash
# Regenerate the README animation from the original screenshots with ImageMagick.
set -euo pipefail
cd "$(dirname "$0")/../docs"
slides=(editor integrations review history claude-approval claude-diff claude-pdf)
width=1440
height=860
gap=14
segment=$(( (width - 96 - gap * (${#slides[@]} - 1)) / ${#slides[@]} ))
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
frames=()
for i in "${!slides[@]}"; do
    src=${slides[i]}.png
    [[ $(identify -format '%wx%h' "$src") == "${width}x${height}" ]] || { echo "Unexpected size: $src" >&2; exit 1; }
    track=()
    for j in "${!slides[@]}"; do
        x=$((48 + j * (segment + gap)))
        color='#465264'
        if ((j < i)); then color='#399c72'; fi
        if ((j == i)); then color='#627084'; fi
        track+=(-fill "$color" -draw "roundrectangle $x,876 $((x + segment - 1)),883 4,4")
    done
    # Keep the screenshot static. Only the active segment changes between slides.
    x=$((48 + i * (segment + gap)))
    convert "$src" -background '#1c222c' -gravity north -extent 1440x900 \
        "${track[@]}" +dither -strip +repage "$tmp/$i.gif"
    frames+=('(' "$tmp/$i.gif" -set delay 8 -set dispose None ')')
    for ((step=1; step<=60; step++)); do
        end=$((step * (segment - 8) / 60 + 7))
        frames+=('(' -size "${segment}x8" xc:"#1c222c"
            -fill "#627084" -draw "roundrectangle 0,0 $((segment - 1)),7 4,4"
            -fill '#62e5a3'
            -draw "roundrectangle 0,0 $end,7 4,4"
            -set page "1440x900+${x}+876" -set delay 8 -set dispose None ')')
    done
done
convert -limit thread 1 "${frames[@]}" +dither -loop 0 -strip "$tmp/gallery.gif"
mv "$tmp/gallery.gif" everleaf.gif
