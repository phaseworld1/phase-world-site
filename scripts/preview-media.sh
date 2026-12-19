#!/bin/bash
# Copies the R2 videos kept locally in .media-cache/ (not in git) into the preview build, because the
# preview artifact cannot load media from other hosts. Files already in the artifact's asset store
# (src/data/preview-assets.json → /_blob/ urls) are skipped, so they don't count against the 256 MiB cap.
set -e
[ -d .media-cache ] || { echo "preview-media: no .media-cache, videos will be missing in the preview"; exit 0; }
python3 - <<'PY'
import json, os, shutil
m = json.load(open('src/data/preview-assets.json'))
for root, _, files in os.walk('.media-cache'):
    for f in files:
        rel = os.path.relpath(os.path.join(root, f), '.media-cache')
        if '/media/' + rel in m: continue
        dst = os.path.join('dist-preview/media', rel); os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(os.path.join(root, f), dst)
PY
