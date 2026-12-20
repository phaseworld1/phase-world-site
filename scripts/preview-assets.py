#!/usr/bin/env python3
"""Preview build only. The preview artifact holds at most 512 files, so:
- files listed in src/data/preview-assets.json (path -> /_blob/<id>, uploaded with upload_asset) are pointed
  at their asset url in every page and left out of dist-preview;
- share images (og.jpg), non-latin font subsets and CMS uploads are left out (the preview doesn't need them)."""
import json, os, re, glob, sys
D = sys.argv[1] if len(sys.argv) > 1 else 'dist-preview'
m = json.load(open('src/data/preview-assets.json'))
keys = sorted(m, key=len, reverse=True)
pat = re.compile('|'.join(re.escape(k) for k in keys)) if keys else None
for f in glob.glob(f'{D}/**/*.html', recursive=True):
    s = open(f, encoding='utf-8').read()
    if pat: s2 = pat.sub(lambda x: m[x.group(0)], s)
    else: s2 = s
    if s2 != s: open(f, 'w', encoding='utf-8').write(s2)
gone = 0
for k in keys:
    p = D + k
    if os.path.isfile(p): os.remove(p); gone += 1
for p in glob.glob(f'{D}/media/projects/*/og.jpg') + glob.glob(f'{D}/og.jpg') + glob.glob(f'{D}/media/uploads/*') + \
         [x for x in glob.glob(f'{D}/assets/*.woff2') if '-latin-' not in x and '-latin.' not in x]:
    os.remove(p); gone += 1
print(f'preview-assets: {len(keys)} mapped, {gone} files left out')
