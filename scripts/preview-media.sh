#!/bin/bash
# Copies the R2 videos (kept locally in .media-cache/, not in git) into the preview build,
# because the preview artifact cannot load media from other hosts.
set -e
[ -d .media-cache ] && cp -R .media-cache/. dist-preview/media/ || echo "preview-media: no .media-cache, videos will be missing in the preview"
