#!/usr/bin/env python3
"""Share images (Open Graph, 1200x630 JPG) for every published project and a branded default.
Source: the project's `ogImage` if set, else its hero/cover image (a video cover uses its poster),
cropped around the hero focus. Run after adding or changing a project:  python3 scripts/make-og.py"""
import json, glob, os, re
from PIL import Image, ImageOps
W, H = 1200, 630
def focus(f):
    m = re.findall(r'([\d.]+)%', f or '')
    return (float(m[0]) / 100, float(m[1]) / 100) if len(m) == 2 else (0.5, 0.45)
def crop(im, fx, fy):
    im = ImageOps.exif_transpose(im).convert('RGB'); s = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x = min(max(round(im.width * fx - W / 2), 0), im.width - W); y = min(max(round(im.height * fy - H / 2), 0), im.height - H)
    return im.crop((x, y, x + W, y + H))
isimg = lambda p: p and re.search(r'\.(webp|jpe?g|png)$', p, re.I)
for f in sorted(glob.glob('src/content/projects/*.json')):
    d = json.load(open(f)); slug = os.path.basename(f)[:-5]
    if d.get('placeholder') or d.get('status') != 'published': continue
    hero, cover = d.get('hero') or {}, d.get('cover') or {}
    src = d.get('ogImage') or next((p for p in [hero.get('src'), hero.get('poster'), cover.get('src'), cover.get('poster')] if isimg(p)), None)
    if not src: print('skip', slug); continue
    out = f'public/media/projects/{slug}/og.jpg'
    crop(Image.open('public' + src), *focus(d.get('ogFocus') or (hero.get('focus') if not d.get('ogImage') else '50% 50%'))).save(out, 'JPEG', quality=84, optimize=True, progressive=True)
    print(out, '<-', src)
# branded default for every other page
bg = Image.new('RGB', (W, H), (5, 5, 5)); mark = Image.open('public/brand/wordmark.png').convert('RGBA')
mark = mark.resize((560, round(mark.height * 560 / mark.width)), Image.LANCZOS)
bg.paste(mark, ((W - mark.width) // 2, (H - mark.height) // 2), mark); bg.save('public/og.jpg', 'JPEG', quality=88)
print('public/og.jpg')
