#!/usr/bin/env bash
# Downloads AI model files required by the backend into the models/ directory.
# These files are git-ignored due to their size and must be downloaded separately.

set -euo pipefail

MODELS_DIR="$(dirname "$0")/models"
FACE_DIR="$MODELS_DIR/face-detection-models"

mkdir -p "$MODELS_DIR" "$FACE_DIR"

# ── U2Net (background removal) ──────────────────────────────────────────────
U2NET="$MODELS_DIR/u2net.onnx"
if [ -f "$U2NET" ]; then
  echo "✓ u2net.onnx already exists ($(du -sh "$U2NET" | cut -f1))"
else
  echo "Downloading u2net.onnx (~168 MB)..."
  curl -L --progress-bar -o "$U2NET" \
    https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx
  echo "✓ u2net.onnx downloaded ($(du -sh "$U2NET" | cut -f1))"
fi

# ── MediaPipe Face Detection (TF.js) ────────────────────────────────────────
MODEL_JSON="$FACE_DIR/model.json"
MODEL_BIN="$FACE_DIR/group1-shard1of1.bin"

if [ -f "$MODEL_JSON" ] && [ -f "$MODEL_BIN" ]; then
  echo "✓ face-detection-models already exist"
else
  echo "Downloading face detection model..."
  BASE_URL="https://tfhub.dev/mediapipe/tfjs-model/face_detection/short/1"
  curl -L --progress-bar -o "$MODEL_JSON" "$BASE_URL/model.json?tfjs-format=file"
  curl -L --progress-bar -o "$MODEL_BIN"  "$BASE_URL/group1-shard1of1.bin?tfjs-format=file"
  echo "✓ face detection model downloaded"
fi

echo ""
echo "All models ready in models/. You can now run: npm start"
