#!/usr/bin/env python3
"""Make the preview build work from any sub-folder (the private preview host
serves files under a prefix): absolute "/x" paths become relative, files that
start with "_" are renamed, and .woff fallbacks are dropped."""
import os, re, sys
root = sys.argv[1] if len(sys.argv) > 1 else 'dist-preview'
# 1. drop .woff fallbacks (woff2 everywhere we care about)
for d, _, fs in os.walk(root):
    for f in fs:
        if f.endswith('.woff'): os.remove(os.path.join(d, f))
# 2. rename _files
renames = {}
for d, _, fs in os.walk(root):
    for f in fs:
        if f.startswith('_'):
            os.rename(os.path.join(d, f), os.path.join(d, 'x' + f)); renames[f] = 'x' + f
ATTR = re.compile(r'((?:src|href|poster|data-src|data-preview|data-full|data-poster|content)=")/(?!/|_blob/)')
for d, _, fs in os.walk(root):
    for f in fs:
        p = os.path.join(d, f)
        if not f.endswith(('.html', '.css', '.js')): continue
        s = open(p, encoding='utf-8').read()
        for a, b in renames.items(): s = s.replace(a, b)
        if f.endswith('.css'):
            s = s.replace(',url(/assets/', ',url(./').replace('url(/assets/', 'url(./')
            s = re.sub(r',url\([^)]*\.woff\) format\("woff"\)', '', s)
        elif f.endswith('.html'):
            depth = os.path.relpath(p, root).count(os.sep)
            prefix = '../' * depth or './'
            s = ATTR.sub(lambda m: m.group(1) + prefix, s)
        open(p, 'w', encoding='utf-8').write(s)
print('relativized', root, renames)
