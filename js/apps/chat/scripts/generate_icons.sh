#!/bin/bash
# Copyright 2026 The ODML Authors.
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

set -e

# Check for ImageMagick 'convert' CLI availability
if ! command -v convert &> /dev/null; then
  echo "Error: ImageMagick 'convert' utility is not installed or not in PATH."
  echo "Please install ImageMagick using your package manager:"
  echo "  Ubuntu/Linux: sudo apt-get install imagemagick"
  echo "  macOS:        brew install imagemagick"
  exit 1
fi

# Script Configuration Default Values
SRC_ICON="public/assets/LiteRT_App_1024x1024px_Symbol-only_1.svg"
BG_COLOR="#020f59"
OUT_DIR="public/icons"

# Overwrite configuration with arguments if provided
if [ -n "$1" ]; then SRC_ICON="$1"; fi
if [ -n "$2" ]; then BG_COLOR="$2"; fi
if [ -n "$3" ]; then OUT_DIR="$3"; fi

# Validate source image exists
if [ ! -f "$SRC_ICON" ]; then
  echo "Error: Source icon file '$SRC_ICON' does not exist."
  exit 1
fi

# Ensure output directory exists
mkdir -p "$OUT_DIR"

echo "========================================="
echo "LiteRT-LM Chat: PWA Icons Generator Script"
echo "========================================="
echo "Source Icon:      $SRC_ICON"
echo "Background Color: $BG_COLOR"
echo "Output Directory: $OUT_DIR"
echo "-----------------------------------------"

# Generator target specs: [size] [scaled_size_for_80_percent_safe_margin]
targets=(
  "192 154"
  "256 206"
  "512 410"
  "1024 820"
)

for target in "${targets[@]}"; do
  read -r size scaled <<< "$target"
  out_file="$OUT_DIR/icon-$size.png"
  
  echo "Generating PWA icon-${size}.png (${size}x${size}px, with 20% safe margin)..."
  
  convert -background none -density 300 "$SRC_ICON" \
    -background "$BG_COLOR" \
    -alpha remove \
    -filter Lanczos \
    -resize "${scaled}x${scaled}" \
    -gravity center \
    -extent "${size}x${size}" \
    -unsharp 0x0.75+0.8+0.008 \
    -define png:compression-filter=5 \
    -define png:compression-level=9 \
    "$out_file"
done

echo "-----------------------------------------"
echo "Success! All PWA icons generated cleanly."
echo "========================================="
